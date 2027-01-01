import {expect,it} from 'vitest';
import {trailNotice} from '../../src/trail-notices';
import {newGame} from '../../src/game/engine';
import {ANIMAL_ROWS} from '../../src/game/unlocks';
it('suppresses all fifteen starting messages without changing saves',()=>{
 for(const species of ANIMAL_ROWS.flat()){
  const state=newGame(species,{version:18,difficulty:1,seeds:[835111,835222,835333]}),before=JSON.stringify(state);
  expect(trailNotice(state.message)).toBe('');expect(JSON.stringify(state)).toBe(before);
 }
});
it.each([
 'A small step closer to home.','You wait. The woodland takes a turn.','You stay hidden while the woodland moves.',
 'Still as a leaf. Moving will reveal you; waiting keeps you hidden.','A distraction. Watch the new intention, then make your move.',
 'Dazed. Make your move.','Curled safely. Wait or unroll.','Unrolled. Ready to move.','A charge. The animal skips its next turn.',
 'Above the wolves. A view over the rocks.','Above the foxes. Watch for owls.','Back on the ground.',
 'Stopped. Choose a new direction.','A flight through the woodland.','Over the rock, toward home.',
 'A quick bound across the meadow.','A silent swoop through the woodland.','A quick pounce through the woodland.',
 '<img src=x onerror="alert(1)">'
])('omits routine or unknown commentary: %s',message=>expect(trailNotice(message)).toBe(''));
it.each([
 'Seeds in your satchel. +5','A berry for the little ones. +10','An egg for the little ones. +10',
 'An acorn for the little ones. +10','A mushroom for dinner. +20','Caught a beetle! A proper dinner. +25',
 'Fresh shoots for the little ones. +6','Fresh clover for the little ones. +8','Fresh leaves for the little ones. +12',
 'Fresh dandelion for the little ones. +6','Gathered earthworm. +10','Gathered caterpillar. +15','Gathered twigs. +8',
 'Caught a rabbit! Dinner for the little ones. +45','Gathered dinner within reach. +65','Caught dinner on the wing.'
])('retains food-eaten notification: %s',message=>expect(trailNotice(message)).toBe(message));
it.each([
 ['A raccoon sniffs out your hiding place! Its red arrow shows the next step.','A raccoon sniffs out your hiding place!'],
 ['A fox spots you! Its red arrow shows the next step.','A fox spots you!'],
 ['A snake stops short.','A snake stops short.'],['An unseen owl stops short.','An unseen owl stops short.'],
 ["A bear's Grab stops short.","A bear's Grab stops short."],["A falcon's attack stops short.","A falcon's attack stops short."],
 ['A wolf blocks your way.','A wolf blocks your way.'],
 ['The flight is blocked. Your heading is unchanged.','The flight is blocked.']
])('retains alert, not its follow-up instructions: %s',(message,expected)=>expect(trailNotice(message)).toBe(expected));
