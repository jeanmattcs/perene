import React,{useEffect,useState} from 'react';
import {get} from '../../api/client';
type Link={minor:boolean;version:number;representativeId:string|null;destinationId:string|null};
export default function RepresentationPanel({claimId,revision,role,name,busy,action}:{claimId:string;revision:number;role:string;name:(id:string)=>string;busy:boolean;action:(path:string,body:unknown,success:string)=>Promise<void>}){
 const [data,setData]=useState<Link|null>(null),[error,setError]=useState('');
 const path='/claims/'+claimId+'/representation';
 useEffect(()=>{let active=true;setData(null);setError('');get<Link>(path).then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[path,revision,role]);
 if(error)return <p role="alert">{error}</p>;
 if(!data||!data.minor)return null;
 return <section className="history"><h3>Proteção de beneficiário menor</h3><p>O recebimento direto não é permitido neste cenário. O patrimônio pode ser destinado a uma conta supervisionada, após revisão das provas e autorização financeira independente.</p>{data.representativeId?<p>Vínculo fictício: {name(data.representativeId)} · versão {data.version}. A representação e a conta precisam de comprovantes revisados.</p>:<p>Nenhum representante vigente. A instituição precisa registrar o vínculo.</p>}{role==='ADVISOR'&&<div className="action-group"><button disabled={busy} onClick={()=>{if(!data.representativeId||window.confirm('Substituir representante? Autorizações pendentes perderão a validade.'))void action(path,{expectedVersion:data.version,fixture:'VALID_LINK_FIXTURE'},'Vínculo fictício registrado. Novas provas são necessárias.')}}>{data.representativeId?'Substituir representante':'Registrar representante fictício'}</button>{data.representativeId&&<button disabled={busy} onClick={()=>{if(window.confirm('Retirar vínculo? Operações pendentes serão bloqueadas.'))void action(path,{expectedVersion:data.version,fixture:'WITHDRAW_LINK_FIXTURE'},'Vínculo retirado.')}}>Retirar vínculo</button>}</div>}<small>Não constitui comprovação jurídica real.</small></section>
}
