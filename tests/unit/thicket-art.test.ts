import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect,it } from 'vitest';
import { SPRITE_ART } from '../../src/sprite-art';
for(const [file,hash] of Object.entries({
 'hedgehog.webp':'45454989ed75ee8196c651691d4a035f325e45775632878e6d80b6ebc8aca97c',
 'badger.webp':'f27d08cca6f75887e5592488bc084e0ace78ee674b6695607ac00607616ed5cf',
 'moose.webp':'0fb61c3d4d2435fc625fc94b737f04c52bb781a649011f01411eb709ba7dbf46',
 'hedgehog-foods.webp':'e0be1aadb1185d295555b55c54f15f4504dbb36c4fc77ed9e34a8e6e58166dc4',
}))it('preserves supplied '+file+' intact',()=>expect(createHash('sha256').update(readFileSync('public/sprites/'+file)).digest('hex')).toBe(hash));
it('normal and curled silhouettes use separate intact sheet crops; twigs stays a separate sprite key',()=>{
 expect(SPRITE_ART.hedgehog.file).toBe(SPRITE_ART.curled.file);expect(SPRITE_ART.hedgehog.crop).not.toEqual(SPRITE_ART.curled.crop);
 for(const k of ['earthworm','caterpillar','hedgehog-beetle']as const)expect(SPRITE_ART[k].file).toBe('hedgehog-foods.webp');
 expect(SPRITE_ART.twigs).toEqual(SPRITE_ART.leaves);
});
