import { prepareTrip } from './game/prepare-trip';
import {FALCON_ENERGY_VERSION} from './game/falcon-energy';
import type { DirectReply, DirectRequest } from './game/prepare-trip';
const scope = globalThis as unknown as { onmessage: ((event: MessageEvent<DirectRequest>) => void) | null; postMessage(reply: DirectReply): void };
scope.onmessage = ({ data }) => {
  try { scope.postMessage({ type: 'ready', seeds: prepareTrip(data).seeds,...(data.species==='falcon'?{profile:FALCON_ENERGY_VERSION}:{}) }); }
  catch (error) { scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'Trip generation failed.' }); }
};
