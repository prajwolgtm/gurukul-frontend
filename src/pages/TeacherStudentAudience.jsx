import { useEffect, useState } from 'react';
import { Alert, Button, Spinner } from 'react-bootstrap';
import CustomAudienceBuilder from '../components/CustomAudienceBuilder';
import teachersAPI from '../api/teachers';
import { useLanguage } from '../i18n/language';

export default function TeacherStudentAudience({ teacherId, departments }) {
  const { t } = useLanguage();
  const [audience, setAudience] = useState(null);
  const [preview, setPreview] = useState(null);
  const [blocked, setBlocked] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [busy, setBusy] = useState('load');
  const [notice, setNotice] = useState(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let current = true;
    teachersAPI.getStudentAudience(teacherId).then(data => {
      if (!current) return;
      setAudience({ audienceCriteria: data.audienceCriteria, customStudents: data.customStudents });
      setAssigned(data.students);
    }).catch(() => {
      if (current) setNotice({ variant: 'danger', label: 'Unable to load assigned students.' });
    }).finally(() => {
      if (current) setBusy('');
    });
    return () => { current = false; };
  }, [teacherId]);

  function updateAudience(update) {
    setAudience(prev => ({ ...prev, ...update }));
    setPreview(null);
    setBlocked([]);
    setDirty(true);
    setNotice(null);
  }

  async function previewAudience() {
    setBusy('preview');
    setNotice(null);
    try {
      const data = await teachersAPI.previewStudentAudience(teacherId, audience);
      setPreview(data);
      setBlocked(data.blockedStudents || []);
    } catch {
      setNotice({ variant: 'danger', label: 'Unable to preview assigned students.' });
    } finally {
      setBusy('');
    }
  }

  async function saveAudience() {
    setBusy('save');
    setNotice(null);
    try {
      const data = await teachersAPI.updateStudentAudience(teacherId, audience);
      setDirty(false);
      setNotice({ variant: 'success', label: 'Student assignments saved.' });
      setAudience({ audienceCriteria: data.audienceCriteria, customStudents: data.customStudents });
      setAssigned(data.students);
      setBlocked(data.blockedStudents || []);
      setPreview(null);
    } catch {
      setNotice({ variant: 'danger', label: 'Unable to save student assignments.' });
    } finally {
      setBusy('');
    }
  }

  if (busy === 'load') return <div role="status"><Spinner size="sm" />{' ' + t('Loading…')}</div>;
  if (!audience) return <Alert variant="danger">{t(notice?.label)}</Alert>;

  return (
    <fieldset disabled={Boolean(busy)} className="d-grid gap-3">
      <CustomAudienceBuilder
        title="Custom Audience"
        description="Mix rules and manual students"
        departments={departments}
        customAudienceRules={audience.audienceCriteria}
        customStudents={audience.customStudents}
        knownStudents={assigned}
        searchStudents={search => teachersAPI.searchAudienceStudents(teacherId, search)}
        onRulesChange={audienceCriteria => updateAudience({ audienceCriteria })}
        onStudentsChange={customStudents => updateAudience({ customStudents })}
      />
      <div className="d-flex flex-wrap gap-2">
        <Button type="button" variant="outline-primary" onClick={previewAudience}>
          {t(busy === 'preview' ? 'Loading…' : 'Preview students')}
        </Button>
        <Button type="button" onClick={saveAudience} disabled={!dirty || Boolean(busy)}>
          {t(busy === 'save' ? 'Saving…' : 'Save student assignments')}
        </Button>
      </div>
      {notice && <Alert className="mb-0" variant={notice.variant}>{t(notice.label)}</Alert>}
      {preview && (
        <div className="selected-students-panel" role="status">
          <strong>{t('Matching students')} ({preview.totalStudents})</strong>
          {!!preview.students?.length && <p className="mb-0">{preview.students.map(student => student.fullName).join(' · ')}</p>}
        </div>
      )}
      {blocked.length > 0 && (
        <details open className="selected-students-panel">
          <summary>{t('Already assigned')} ({blocked.length})</summary>
          <ul className="mt-2 mb-0">
            {blocked.map(student => (
              <li key={student._id}>{[student.fullName, student.admissionNo].filter(Boolean).join(' · ')}</li>
            ))}
          </ul>
        </details>
      )}
      <details className="selected-students-panel">
        <summary>{t('Assigned students')} ({assigned.length})</summary>
        {assigned.length > 0 && (
          <ul className="mt-2 mb-0">
            {assigned.map(student => (
              <li key={student._id}>{[student.fullName, student.admissionNo, student.currentStandard].filter(Boolean).join(' · ')}</li>
            ))}
          </ul>
        )}
      </details>
    </fieldset>
  );
}
