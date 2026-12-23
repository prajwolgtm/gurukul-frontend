import { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap';
import api from '../api/client';
const time = value => value ? new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) : '-';
export default function GateHistory({ studentId }) {
  const [period,setPeriod]=useState('all'), [from,setFrom]=useState(''), [to,setTo]=useState(''), [page,setPage]=useState(1);
  const [result,setResult]=useState(null), [error,setError]=useState(''), [loading,setLoading]=useState(false);
  useEffect(()=>{
    if(period==='custom' && (!from||!to||from>to)) return;
    let live=true;setLoading(true);setError('');
    api.get('/requests/gate/history',{params:{studentId,period,from,to,page}}).then(({data})=>{if(live)setResult(data);}).catch(e=>{if(live)setError(e.response?.data?.message||'Unable to load history');}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[studentId,period,from,to,page]);
  return <section className="mt-4"><h2 className="h5">Gate History</h2>
    <div className="d-flex flex-wrap gap-2 mb-3">
      <Form.Select aria-label="History period" className="w-auto" value={period} onChange={e=>{setPeriod(e.target.value);setPage(1);}}>{[['all','All time'],['day','Today'],['week','Last 7 days'],['year','This year'],['custom','Custom dates']].map(([k,l])=><option key={k} value={k}>{l}</option>)}</Form.Select>
      {period==='custom'&&<><Form.Control aria-label="From date" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1);}}/><Form.Control aria-label="To date" type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1);}}/></>}
    </div>
    {error&&<Alert variant="danger">{error}</Alert>}
    {loading?<Spinner size="sm"/>:result&&<><p className="text-muted">{result.total} records</p><div className="d-grid gap-3">
      {result.data.map(r=><Card key={r.id}><Card.Body><div className="d-flex flex-wrap justify-content-between gap-2"><strong>{r.student?.fullName||r.parent?.name||'Visitor'} / {r.student?.admissionNo||''}</strong><span className={'badge '+(r.status==='approved'?'bg-success':'bg-secondary')}>{r.status}</span></div><div className="text-muted small mb-2">{r.requestId} · {r.type}</div>
        <dl className="row g-2 mb-0" style={{overflowWrap:'anywhere'}}>
          {Object.entries({'Purpose':r.purpose,'Parent':r.parent?.name,'Contact':r.parent?.phone,'Visitors':r.visitors?.map(v=>v.name).join(', '),'Meeting':r.meetingTargets?.join(', ').replaceAll('_',' '),'Vehicle':r.vehicleDetails,'Short outing':r.wantsShortOuting?'Requested':undefined,'Requested by':r.requestedBy?.fullName,'Requested at':time(r.requestedAt),'Approved/reviewed by':r.reviewedBy?.fullName,'Reviewed at':time(r.reviewedAt),'Requested from':time(r.preferredDate),'Requested to':time(r.preferredEndDate),'Approved date':r.approvedDate?time(r.approvedDate):undefined,'Approved time':r.approvedStartTime? r.approvedStartTime+' - '+r.approvedEndTime+' IST':undefined,'Parent entered':time(r.entryTime),'Entry recorded by':r.gateActors?.entry?.fullName,'Parent exited':time(r.exitTime),'Child exit approved by':r.childExitApprovedBy?.fullName,'Child exit approved at':time(r.childExitApprovedAt),'Student left':time(r.childOutTime),'Exit recorded by':r.gateActors?.exit?.fullName,'Student returned':time(r.childReturnTime),'Return recorded by':r.gateActors?.childReturn?.fullName,'Expected return':time(r.expectedDropAt),'Late minutes':r.lateMinutes,'Review notes':r.reviewComments}).filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=><div className="col-12 col-sm-6 col-lg-4" key={k}><dt className="small text-muted">{k}</dt><dd className="mb-1">{v}</dd></div>)}
        </dl></Card.Body></Card>)}
    </div><div className="d-flex align-items-center gap-2 mt-3"><Button size="sm" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</Button><span>{page}</span><Button size="sm" disabled={page*25>=result.total} onClick={()=>setPage(p=>p+1)}>Next</Button></div></>}
  </section>;
}
