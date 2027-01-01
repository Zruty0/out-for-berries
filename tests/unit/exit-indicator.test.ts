import {it,expect} from 'vitest';
import {exitIndicator} from '../../src/exit-indicator';
it.each([
 ['N','↑','north'],['NE','↗','northeast'],['E','→','east'],['SE','↘','southeast'],
 ['S','↓','south'],['SW','↙','southwest'],['W','←','west'],['NW','↖','northwest'],['Here','●','here'],
])('represents exit direction %s with an arrow and accessible words',(direction,arrow,label)=>{
 expect(exitIndicator(direction)).toEqual({arrow,label:'Exit '+label});
});
