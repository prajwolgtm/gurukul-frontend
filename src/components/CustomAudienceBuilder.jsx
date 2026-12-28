import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Row } from 'react-bootstrap';
import academicAPI from '../api/academic';
import studentsAPI from '../api/students';
import { useLanguage } from '../i18n/language';
import OptionTileGrid from './OptionTileGrid';

// Standard options for student selection
export const STANDARD_OPTIONS = [
  'Pratham 1st Year',
  'Pratham 2nd Year',
  'Pratham 3rd Year',
  'Pravesh 1st Year',
  'Pravesh 2nd Year',
  'Moola 1st Year',
  'Moola 2nd Year',
  'B.A. 1st Year',
  'B.A. 2nd Year',
  'B.A. 3rd Year',
  'M.A. 1st Year',
  'M.A. 2nd Year'
];

const getStudentId = (student) => student?._id || student?.id || student?.student;

const getStudentName = (student) => (
    student?.fullName ||
    student?.personalInfo?.fullName ||
    student?.student?.fullName ||
    'Student'
  );

const getStudentMeta = (student) => [
    student?.admissionNo || student?.studentId,
    student?.department?.name,
    student?.currentStandard
  ].filter(Boolean).join(' | ');


const emptyRule = {
  selectionType: 'department',
  targetDepartment: '',
  targetSubDepartments: [],
  targetBatches: [],
  targetStandards: [],
  targetDepartmentStandard: ''
};

export default function CustomAudienceBuilder({
  title = 'Custom Audience Builder',
  description = 'Mix Veda, Shakha, Batch, Standard, and manually selected students in one exam.',
  departments,
  customAudienceRules,
  customStudents,
  knownStudents = [],
  previewStudents = [],
  searchStudents,
  onRulesChange,
  onStudentsChange
}) {
  const { t: translateLabel } = useLanguage();
  const [customRuleForm, setCustomRuleForm] = useState(emptyRule);
  const [departmentOptions, setDepartmentOptions] = useState({});
  const [customStudentSearch, setCustomStudentSearch] = useState('');
  const [customStudentResults, setCustomStudentResults] = useState([]);
  const [studentCache, setStudentCache] = useState({});
  const [customStudentSearchLoading, setCustomStudentSearchLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const departmentId = customRuleForm.targetDepartment;
  const { subDepartments: customSubDepartments = [], batches: customBatches = [] } = departmentOptions[departmentId] || {};
  const ruleDepartments = [...new Set(customAudienceRules
    .filter(rule => ['subDepartment', 'batch'].includes(rule.selectionType))
    .map(rule => rule.targetDepartment).filter(Boolean))].sort().join(',');

  useEffect(() => {
    let current = true;
    const ids = [...new Set([departmentId, ...ruleDepartments.split(',')].filter(Boolean))];
    if (!ids.length) return undefined;
    Promise.all(ids.map(async id => {
      const [shakhas, batches] = await Promise.all([academicAPI.getSubDepartments(id), academicAPI.getDepartmentBatches(id)]);
      return [id, { subDepartments: shakhas.subDepartments || [], batches: batches.batches || [] }];
    })).then(entries => {
      if (current) setDepartmentOptions(prev => ({ ...prev, ...Object.fromEntries(entries) }));
    }).catch(() => {
      if (current) setNotice('Could not load Shakhas and batches.');
    });
    return () => { current = false; };
  }, [departmentId, ruleDepartments]);

  const handleCustomRuleChange = ({ target: { name, value } }) => {
    setNotice('');
    setCustomRuleForm(prev => {
      if (name === 'selectionType') return { ...emptyRule, selectionType: value };
      if (name === 'targetDepartment') return { ...emptyRule, selectionType: prev.selectionType, targetDepartment: value };
      return { ...prev, [name]: value };
    });
  };

  const handleAddCustomRule = () => {
    const rule = customRuleForm;
    const hasRequiredTarget = rule.selectionType === 'standard'
      ? rule.targetStandards.length > 0
      : rule.targetDepartment && {
          department: true,
          departmentStandard: rule.targetDepartmentStandard,
          subDepartment: rule.targetSubDepartments.length > 0,
          batch: rule.targetBatches.length > 0
        }[rule.selectionType];
    if (!hasRequiredTarget) {
      setNotice('Select the required Veda, Shakha, Batch, or Standard before adding a rule.');
      return;
    }
    setNotice('');
    if (!customAudienceRules.some(saved => JSON.stringify(saved) === JSON.stringify(rule))) {
      onRulesChange([...customAudienceRules, rule]);
    }
  };

  const handleSearchCustomStudents = async () => {
    if (customStudentSearchLoading) return;
    const search = customStudentSearch.trim();
    if (search.length < 2) {
      setCustomStudentResults([]);
      return;
    }
    setNotice('');
    setCustomStudentSearchLoading(true);
    try {
      const response = searchStudents
        ? await searchStudents(search)
        : await studentsAPI.getStudents({ search, status: 'active', page: 1, limit: 20 });
      const students = response.students || response.data?.students || [];
      setCustomStudentResults(students);
      setStudentCache(prev => ({ ...prev, ...Object.fromEntries(students.map(student => [getStudentId(student), student])) }));
    } catch {
      setNotice('Could not search students. Please try again.');
    } finally {
      setCustomStudentSearchLoading(false);
    }
  };

  const addCustomStudent = student => {
    const id = getStudentId(student);
    if (id && !customStudents.includes(id)) onStudentsChange([...customStudents, id]);
  };
  const removeCustomStudent = id => onStudentsChange(customStudents.filter(studentId => studentId !== id));
  const selectedCustomStudents = customStudents.map(id =>
    studentCache[id] || knownStudents.find(student => getStudentId(student) === id) ||
    previewStudents.find(student => getStudentId(student) === id) || { _id: id, fullName: 'Selected student' }
  );

  const getRuleLabel = rule => {
    const department = departments.find(item => item._id === rule.targetDepartment)?.name || translateLabel('Any Veda');
    const options = departmentOptions[rule.targetDepartment];
    if (rule.selectionType === 'department') return `${translateLabel('Entire Veda')} · ${department}`;
    if (rule.selectionType === 'departmentStandard') return `${department} · ${rule.targetDepartmentStandard}`;
    if (rule.selectionType === 'standard') return rule.targetStandards.join(', ');
    const isShakha = rule.selectionType === 'subDepartment';
    const ids = isShakha ? rule.targetSubDepartments : rule.targetBatches;
    const items = isShakha ? options?.subDepartments : options?.batches;
    const names = ids.map(id => items?.find(item => item._id === id)?.name).filter(Boolean);
    const selection = names.length ? names.join(', ') : `${ids.length} ${translateLabel(isShakha ? 'Shakhas' : 'Batches')}`;
    return `${department} · ${selection}`;
  };

  return (
    <div className="custom-audience-builder">
      <div className="custom-audience-header">
        <div>
          <h6>{translateLabel(title)}</h6>
          <p>{translateLabel(description)}</p>
        </div>
        <Badge bg="primary">
          {customAudienceRules.length}{" " + translateLabel("rules +") + " "}{customStudents.length}{" " + translateLabel("manual")}
        </Badge>
      </div>

      {notice && <Alert variant="warning">{translateLabel(notice)}</Alert>}
      <Row className="g-3">
        <Col lg={7}>
          <div className="audience-builder-panel">
            <div className="audience-panel-title">{translateLabel("Add students by rule")}</div>
            <Row className="g-2">
              <Col md={6}>
                <Form.Group>
                  <Form.Label>{translateLabel("Rule Type")}</Form.Label>
                  <Form.Select
                    aria-label={translateLabel("Rule Type")}
                      name="selectionType"
                    value={customRuleForm.selectionType}
                    onChange={handleCustomRuleChange}
                  >
                    <option value="department">{translateLabel("Entire Veda")}</option>
                    <option value="departmentStandard">{translateLabel("Veda + Standard")}</option>
                    <option value="subDepartment">{translateLabel("Shakha(s)")}</option>
                    <option value="batch">{translateLabel("Batch(es)")}</option>
                    <option value="standard">{translateLabel("Standard(s)")}</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              {customRuleForm.selectionType !== 'standard' && (
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>{translateLabel("Veda")}</Form.Label>
                    <Form.Select
                      aria-label={translateLabel("Veda")}
                        name="targetDepartment"
                      value={customRuleForm.targetDepartment}
                      onChange={handleCustomRuleChange}
                    >
                      <option value="">{translateLabel("Select Veda")}</option>
                      {departments.map(dept => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name} ({dept.code})
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}

              {customRuleForm.selectionType === 'subDepartment' && (
                <Col md={12}>
                  <div className="mini-option-block">
                    <Form.Label>{translateLabel("Shakha")}</Form.Label>
                    <OptionTileGrid
                      items={customSubDepartments}
                      selected={customRuleForm.targetSubDepartments}
                      onToggle={(value) => {
                        setCustomRuleForm(prev => ({
                          ...prev,
                          targetSubDepartments: prev.targetSubDepartments.includes(value)
                            ? prev.targetSubDepartments.filter(id => id !== value)
                            : [...prev.targetSubDepartments, value]
                        }));
                      }}
                      getLabel={(subDept) => subDept.name}
                      getMeta={(subDept) => subDept.code}
                      emptyText={customRuleForm.targetDepartment ? translateLabel("No Shakhas found.") : translateLabel("Select a Veda first.")}
                      disabled={!customRuleForm.targetDepartment}
                    />
                  </div>
                </Col>
              )}

              {customRuleForm.selectionType === 'batch' && (
                <Col md={12}>
                  <div className="mini-option-block">
                    <Form.Label>{translateLabel("Batch")}</Form.Label>
                    <OptionTileGrid
                      items={customBatches}
                      selected={customRuleForm.targetBatches}
                      onToggle={(value) => {
                        setCustomRuleForm(prev => ({
                          ...prev,
                          targetBatches: prev.targetBatches.includes(value)
                            ? prev.targetBatches.filter(id => id !== value)
                            : [...prev.targetBatches, value]
                        }));
                      }}
                      getLabel={(batch) => batch.name}
                      getMeta={(batch) => `${batch.code || 'Batch'} - ${batch.academicYear || 'Year not set'}`}
                      emptyText={customRuleForm.targetDepartment ? translateLabel("No batches found.") : translateLabel("Select a Veda first.")}
                      disabled={!customRuleForm.targetDepartment}
                    />
                  </div>
                </Col>
              )}

              {customRuleForm.selectionType === 'departmentStandard' && (
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>{translateLabel("Standard")}</Form.Label>
                    <Form.Select
                      aria-label={translateLabel("Standard")}
                        name="targetDepartmentStandard"
                      value={customRuleForm.targetDepartmentStandard}
                      onChange={handleCustomRuleChange}
                    >
                      <option value="">{translateLabel("Select Standard")}</option>
                      {STANDARD_OPTIONS.map(standard => (
                        <option key={standard} value={standard}>{standard}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}

              {customRuleForm.selectionType === 'standard' && (
                <Col md={12}>
                  <div className="mini-option-block">
                    <Form.Label>{translateLabel("Standard")}</Form.Label>
                    <OptionTileGrid
                      items={STANDARD_OPTIONS.map(standard => ({ value: standard, name: standard }))}
                      selected={customRuleForm.targetStandards}
                      onToggle={(value) => {
                        setCustomRuleForm(prev => ({
                          ...prev,
                          targetStandards: prev.targetStandards.includes(value)
                            ? prev.targetStandards.filter(id => id !== value)
                            : [...prev.targetStandards, value]
                        }));
                      }}
                      getLabel={(standard) => standard.name}
                      columns="standard"
                    />
                  </div>
                </Col>
              )}

              <Col md={12}>
                <Button type="button" variant="outline-primary" onClick={handleAddCustomRule}>
                  {translateLabel("Add Rule")}
                </Button>
              </Col>
            </Row>

            <div className="audience-rule-list">
              {customAudienceRules.length === 0 ? (
                <p className="text-muted mb-0">{translateLabel("No rules added yet.")}</p>
              ) : (
                customAudienceRules.map((rule, index) => (
                  <div key={`${rule.selectionType}-${index}`} className="audience-rule-chip">
                    <span>{getRuleLabel(rule)}</span>
                    <Button type="button"
                      variant="link"
                      size="sm"
                      onClick={() => onRulesChange(customAudienceRules.filter((_, ruleIndex) => ruleIndex !== index))}
                    >
                      {translateLabel("Remove")}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </Col>

        <Col lg={5}>
          <div className="audience-builder-panel">
            <div className="audience-panel-title">{translateLabel("Manual student add")}</div>
            <div className="student-search-row">
              <Form.Control
                value={customStudentSearch}
                onChange={(e) => setCustomStudentSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSearchCustomStudents();
                  }
                }}
                aria-label={translateLabel("Search name or admission no")}
                      placeholder={translateLabel("Search name or admission no")}
              />
              <Button type="button"
                variant="outline-secondary"
                onClick={handleSearchCustomStudents}
                disabled={customStudentSearchLoading}
              >
                {customStudentSearchLoading ? '...' : translateLabel("Search")}
              </Button>
            </div>

            <div className="student-picker-results">
              {customStudentResults.length === 0 ? (
                <p className="text-muted mb-0">{translateLabel("Search to add specific students.")}</p>
              ) : (
                customStudentResults.map(student => {
                  const studentId = getStudentId(student);
                  const selected = customStudents.includes(studentId);
                  return (
                    <div key={studentId} className="student-picker-row">
                      <div>
                        <strong>{getStudentName(student)}</strong>
                        <span>{getStudentMeta(student) || translateLabel("No academic details")}</span>
                      </div>
                      <Button type="button"
                        variant={selected ? 'success' : 'outline-primary'}
                        size="sm"
                        disabled={student.alreadyAssigned}
                        onClick={() => selected ? removeCustomStudent(studentId) : addCustomStudent(student)}
                      >
                        {translateLabel(student.alreadyAssigned ? "Already assigned" : selected ? "Added" : "Add")}
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </Col>

        <Col md={12}>
          <div className="selected-students-panel">
            <div className="audience-panel-title">{translateLabel("Manually selected students")}</div>
            {selectedCustomStudents.length === 0 ? (
              <p className="text-muted mb-0">{translateLabel("No manual students selected.")}</p>
            ) : (
              <div className="selected-student-grid">
                {selectedCustomStudents.map(student => {
                  const studentId = getStudentId(student);
                  return (
                    <div key={studentId} className="selected-student-chip">
                      <span>
                        <strong>{getStudentName(student)}</strong>
                        <small>{getStudentMeta(student)}</small>
                      </span>
                      <Button type="button" variant="link" size="sm" onClick={() => removeCustomStudent(studentId)}>
                        {translateLabel("Remove")}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Col>
      </Row>
    </div>
  );
}
