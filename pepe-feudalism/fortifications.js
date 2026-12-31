import {castleDefense} from './economy.js';
import {gateBonus} from './kingdom.js';
import {governorDefense} from './governors.js';
import {capitalGate} from './capitals.js';

// Siege combat, Fronts and the general's relief forecast share one gate.
export const gateStrength=(state,site)=>240+gateBonus(state)+castleDefense(state,site)+governorDefense(state,site)+capitalGate(state)+(state.throne?.law==='bastion'?100:0);
