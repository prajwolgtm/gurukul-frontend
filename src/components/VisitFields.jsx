import { Form, Row, Col } from 'react-bootstrap';
export const emptyVisit = () => ({ meetingTargets: [], visitReason: 'regular', preferredDate: '', preferredEndDate: '', purpose: '', numberOfVisitors: 1, visitors: [{ name: '' }], wantsShortOuting: false, vehicleDetails: '' });
export default function VisitFields({ value, onChange }) {
  const set = (key, val) => onChange({ ...value, [key]: val });
  return <div className="d-grid gap-3">
    <fieldset><legend className="fs-6 fw-semibold">Whom to meet</legend>
      {Object.entries({ veda_office: 'Visit Veda Office', student: 'Meet Student', class_teacher: 'Meet Class Teacher', principal_office: 'Visit Principal Office' }).map(([key,label]) =>
        <Form.Check key={key} id={'meet-'+key} className="py-2" label={label} checked={value.meetingTargets.includes(key)} onChange={e => set('meetingTargets', e.target.checked ? [...value.meetingTargets,key] : value.meetingTargets.filter(v=>v!==key))} />)}
    </fieldset>
    <Form.Group controlId="visit-purpose"><Form.Label>Visit request for</Form.Label><Form.Select value={value.visitReason} onChange={e=>set('visitReason',e.target.value)}>
      <option value="regular">Regular Visit</option><option value="medical_emergency">Medical Emergency</option><option value="academic_discussion">Academic Discussion</option><option value="other">Other</option>
    </Form.Select></Form.Group>
    {value.visitReason==='other' && <Form.Group controlId="visit-other"><Form.Label>Other reason</Form.Label><Form.Control required as="textarea" maxLength={500} value={value.purpose} onChange={e=>set('purpose',e.target.value)} /></Form.Group>}
    <Row className="g-2">{[['preferredDate','From date'],['preferredEndDate','To date']].map(([key,label])=><Col xs={12} sm={6} key={key}><Form.Group controlId={'visit-'+key}><Form.Label>{label}</Form.Label><Form.Control required type="date" min={key==='preferredEndDate'?value.preferredDate:undefined} value={value[key]} onChange={e=>onChange({...value,[key]:e.target.value,...(key==='preferredDate' && (!value.preferredEndDate || value.preferredEndDate<e.target.value)?{preferredEndDate:e.target.value}:{})})}/></Form.Group></Col>)}</Row>
    <Form.Group controlId="visit-visitors"><Form.Label>Number of visitors</Form.Label><Form.Select value={value.numberOfVisitors} onChange={e=>{const count=Number(e.target.value);onChange({...value,numberOfVisitors:count,visitors:Array.from({length:count},(_,i)=>value.visitors[i]||{name:''})});}}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</Form.Select></Form.Group>
    {value.visitors.map((v,i)=><Form.Group key={i} controlId={'visitor-name-'+i}><Form.Label>Visitor {i+1} name</Form.Label><Form.Control required maxLength={150} value={v.name} onChange={e=>set('visitors',value.visitors.map((item,j)=>i===j?{...item,name:e.target.value}:item))}/></Form.Group>)}
    <Form.Check id="visit-outing" className="py-2" label="Want to take the student outside Sri Sri Gurukul for a few hours" checked={value.wantsShortOuting} onChange={e=>set('wantsShortOuting',e.target.checked)}/>
    {value.wantsShortOuting && <p className="small text-muted mb-0">A separate approved child exit and return pass is required before taking the student outside.</p>}
    <Form.Group controlId="visit-vehicle"><Form.Label>Vehicle details (optional)</Form.Label><Form.Control maxLength={200} value={value.vehicleDetails} onChange={e=>set('vehicleDetails',e.target.value)}/></Form.Group>
  </div>;
}
