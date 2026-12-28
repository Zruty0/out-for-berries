import { newGame, levelOf, visibleTiles, lineOfSight, canMove, key, passable, tileAt } from '../src/game/engine';
import { decodeSave } from '../src/game/storage';
export function ambushScene(species:'mouse'|'owl'='mouse'){
  const original=newGame(species,species==='owl'?{version:4,difficulty:1,seeds:[734111,734222,734333]}:undefined),level=levelOf(original);
  for(let y=2;y<level.height-2;y++)for(let x=2;x<level.width-2;x++)for(const [dx,dy,direction] of [[1,0,'east'],[-1,0,'west'],[0,1,'south'],[0,-1,'north']] as const){
    const g={x,y},from={x:x-2*dx,y:y-2*dy},mid={x:x-dx,y:y-dy};
    if(tileAt(level,g)!=='grass'||![from,mid].every(p=>passable(level,p)&&tileAt(level,p)!=='exit')||!lineOfSight(level,from,g))continue;
    const s=structuredClone(original),snake=species==='mouse'?s.snakes[0]:s.prey!.find(p=>p.kind==='snake')!;
    if([...s.beetles,...s.snakes,...(s.prey??[])].some(p=>p.id!==snake.id&&[g,from,mid].some(q=>key(q)===key(p))))continue;
    s.mouse=from;snake.x=x;snake.y=y;
    if(species==='owl'){
      s.turn=1;snake.ambush={start:1,end:8,discovered:false};
      // Keep this saved concealment fixture focused: live mice stay outside the ambusher's sight.
      const occupied=new Set([s.mouse,...s.food,...s.beetles,...s.snakes,...s.prey!].map(key));
      for(const p of s.prey!.filter(p=>p.kind==='mouse')){
        let placed=false;
        for(let yy=1;yy<level.height-1&&!placed;yy++)for(let xx=1;xx<level.width-1&&!placed;xx++){
          const q={x:xx,y:yy};if(passable(level,q)&&tileAt(level,q)!=='exit'&&!occupied.has(key(q))&&Math.abs(xx-x)+Math.abs(yy-y)>7){p.x=xx;p.y=yy;occupied.add(key(q));placed=true;}
        }
        if(!placed)throw Error('No distant mouse site');
      }
    }
    s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
    if(!decodeSave(JSON.stringify(s)))continue;
    return {state:s,snakeId:snake.id,dx,dy,direction};
  }
  throw Error('No grass ambush scene');
}
export function squeezeScene(){
  for(let seed=101;seed<121;seed++){
  const s=newGame('mouse',{version:4,difficulty:5,seeds:[seed,seed+1000,seed+2000]}),level=levelOf(s),occupied=new Set([...s.snakes,...s.beetles].map(key));
  for(let y=1;y<level.height-1;y++)for(let x=1;x<level.width-1;x++)for(const [dx,dy,direction] of [[-1,-1,'northwest'],[1,-1,'northeast'],[-1,1,'southwest'],[1,1,'southeast']] as const){
    const from={x,y},target={x:x+dx,y:y+dy};
    if(!passable(level,from)||tileAt(level,from)==='exit'||tileAt(level,target)==='exit'||occupied.has(key(from))||occupied.has(key(target)))continue;
    s.mouse=from;
    if(!canMove(s,dx,dy))continue;
    s.seen=[...new Set([...s.seen,...visibleTiles(s)])].sort();
    if(decodeSave(JSON.stringify(s)))return {state:s,dx,dy,direction,target};
  }
  }
  throw Error('No squeeze corner scene');
}
