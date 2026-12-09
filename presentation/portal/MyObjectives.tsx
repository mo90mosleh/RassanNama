import {Target} from 'lucide-react';
import type {Data} from './types';
import {number, objectivePace, paceStatusLabels} from './okr/model';
import {currentDepartmentObjectives} from './okr/portfolio-storage';

const tehranDate = new Intl.DateTimeFormat('en-CA', {
  timeZone:'Asia/Tehran', year:'numeric', month:'2-digit', day:'2-digit',
});

export function MyObjectives({data}:{data:Data}){
  const access=data.authorization;
  const portfolio=data.okr?.portfolio;
  if(!access||!portfolio)return null;

  const today=tehranDate.format(new Date());
  const {current,objectives}=currentDepartmentObjectives(portfolio,access.departmentIds,access.orgCurrentObjectives,today);
  return <section className="panel padded dashboard-my-goals" aria-labelledby="my-objectives-title">
    <h2 id="my-objectives-title"><Target size={18}/> اهداف من</h2>
    {!objectives.length&&<p>برای این دوره هدفی ثبت نشده است.</p>}
    {current.map(cycle=>{
      const goals=objectives.filter(goal=>goal.cycleId===cycle.id);
      if(!goals.length)return null;
      return <section key={cycle.id}>
        <h3>{cycle.title}</h3>
        <ul>{goals.map(goal=>{
          const pace=objectivePace(portfolio,goal.id,new Date(today+'T12:00:00'));
          const unit=data.units.find(unit=>unit.id===goal.ownerUnitId);
          return <li key={goal.id}>
            <strong>{goal.title}</strong>
            {unit&&<small> · {unit.name}</small>}
            <p>{number.format(pace.actual)}٪ · {paceStatusLabels[pace.status]}</p>
            <ul>{portfolio.keyResults.filter(result=>result.objectiveId===goal.id)
              .map(result=><li key={result.id}>{result.title} · {number.format(result.current)} / {number.format(result.target)} {result.unit}</li>)}</ul>
          </li>;
        })}</ul>
      </section>;
    })}
  </section>;
}
