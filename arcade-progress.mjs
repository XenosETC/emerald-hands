import {SAVE_KEY as soulKey, readSave, createState, WORLDS, levelFor} from './pepe-soul-world/core.js?v=shrine-20261013';
import {questGuidance} from './pepe-soul-world/quest-guidance.js?v=5';
import {oathSummary} from './pepe-soul-world/oath-summary.js?v=1';
import {SAVE_KEY as campaignKey, migrateSave} from './pepe-feudalism/campaign.js';
import {hydrateAdventure, QUESTS} from './pepe-feudalism/adventure.js';
import {NODES} from './pepe-feudalism/world-data.js';
import './paradox-campaign.js?v=encounters-2';
import {matchKey as checkersKey, decodeMatch} from './pepe-checkers/match-save.mjs?v=draw-2';
import {newGame as newCheckers, play as playCheckers} from './pepe-checkers/engine.mjs?v=draw-2';
const paradox = globalThis.ParadoxCampaign;

export const keys = Object.freeze({soulWorld: soulKey, feudalism: campaignKey, templeRun: 'pepe-temple-run-v1', paradox: paradox.key, pepeCheckers: checkersKey});
export const templeRecoveryKey = keys.templeRun + ':recovery';
const unavailable = () => ({status: 'unavailable', label: 'Save unavailable', summary: 'Saved progress could not be read.', goal: 'Open the game to check its local save.', action: 'Open game'});
const fresh = () => ({status: 'empty', label: 'A new journey', summary: 'No saved progress on this device.', goal: 'Open the game to begin.', action: 'Start playing'});
const town = id => NODES.find(node => node.id === id)?.name || 'Crownhaven';

export function summarize(id, value) {
  if (id === 'paradox') {
    if (value?.version !== 1 || !paradox.stages.some(stage => stage.id === value.current && !stage.planned)) return unavailable();
    const save = paradox.normalize(value);
    const stage = paradox.stages.find(stage => stage.id === save.current);
    const complete = paradox.stages.filter(stage => !stage.planned).every(stage => save.completed.includes(stage.id));
    const checkpoint = save.inProgress;
    const goal = complete ? 'Two realms complete. Revisit cleared trails or camp; later realms are planned.'
      : stage.base ? `Rest at ${stage.name}. Review journey gear or ${stage.level===2?'finish this chapter':'set out for the next realm'}.`
      : `${checkpoint ? `Resume at lantern ${checkpoint.slot + 1}. ` : ''}${paradox.trailAdvice[stage.id]}`;
    return {status:'saved', label:complete?'Chapter complete':stage.base?'Saved camp':checkpoint?'Saved lantern':'Saved journey',
      summary:`Level ${stage.level} · Stage ${stage.stage}/5 · ${stage.name}`, goal,
      action:complete?'Revisit journey':stage.base?'Return to camp':'Continue journey'};
  }
  if (id === 'pepeCheckers') {
    if (!['local','bot'].includes(value?.mode) || !['casual','standard','expert'].includes(value?.difficulty)) return unavailable();
    let restored;
    try { restored = decodeMatch(JSON.stringify(value),value.mode,value.difficulty); } catch { return unavailable(); }
    if (!restored) return unavailable();
    const game = restored.moves.reduce((position,move)=>playCheckers(position,move.from,move.to),newCheckers({repetition:restored.repetition}));
    const finished = Boolean(game.winner || game.draw);
    const side = game.turn===1?'Emerald':value.mode==='bot'?'Kekbot':'Crimson';
    const coordinate = index=>'abcdefgh'[index%8].toUpperCase()+(8-Math.floor(index/8));
    const goal = game.draw ? 'Draw by repetition. Review the match or begin a rematch.'
      : game.winner ? `${game.winner===1?'Emerald':value.mode==='bot'?'Kekbot':'Crimson'} won. Review the match or begin a rematch.`
      : game.chain!==null ? `${side} must continue the jump with ${coordinate(game.chain)}.` : `${side} to move. Continue from the saved position.`;
    return {status:'saved',label:finished?'Finished match':'Saved match',
      summary:`${value.mode==='bot'?'Kekbot':'Local two-player'} · ${restored.moves.length} saved ${restored.moves.length===1?'move':'moves'}`,
      goal,action:finished?'Review match':'Continue match'};
  }
  if (id === 'soulWorld') {
    if (!readSave(value)) return unavailable();
    // Reuse the game's restore rules and quest guidance. This is an in-memory
    // projection of the saved checkpoint, never a running game or a save write.
    const state = createState(value);
    const oath=oathSummary(state),allClaimed=!!oath&&oath.claimed===oath.total,atHome=state.world==='academy';
    const goal=allClaimed&&atHome?(oath.templeCleared?'Oath and Emerald Temple complete. Revisit realms or refine your build.':
      'Emerald Temple unlocked. Reach the academy gate to challenge the Jade Abbot.'):questGuidance(state).text;
    return {status: 'saved', label: oath?'Oath fulfilled':'Saved checkpoint',
      summary: `Level ${levelFor(state.xp).level} · ${WORLDS.find(world => world.id === state.world).name} · ${state.seals.length}/3 seals`,
      goal, action: atHome&&oath?.ready?'Review rewards':atHome&&allClaimed?'Revisit journey':'Continue journey'};
  }
  if (id === 'feudalism') {
    const restored = migrateSave(value);
    if (!restored) return unavailable();
    const state = hydrateAdventure(restored);
    const ready = QUESTS.find(quest => state.quests[quest.id] === 'ready');
    const active = QUESTS.find(quest => state.quests[quest.id] === 'active');
    return {status: 'saved', label: 'Saved campaign',
      summary: `Level ${state.level} · ${town(state.location)} · ${state.army.length} ${state.army.length === 1 ? 'soldier' : 'soldiers'}`,
      goal: ready ? `Claim ${ready.name} in ${town(ready.board)}.` : active ? `${active.name} · Head to ${town(active.target)}.` : 'Review town contracts and prepare your warband.',
      action: 'Continue campaign'};
  }
  if (id === 'templeRun') {
    if (!value || !Number.isSafeInteger(value.best) || value.best < 0) return unavailable();
    return {status: 'saved', label: 'Saved distance record', summary: `Best ${value.best.toLocaleString()} m`,
      goal: 'Start a new run and chase your best distance.', action: 'Run again'};
  }
  return null;
}

export function read(storage) {
  return Object.fromEntries(Object.entries(keys).map(([id, key]) => {
    try {
      const raw = storage.getItem(key);
      if(id==='templeRun'){
        const record=text=>{try{if(typeof text!=='string'||text.length>250_000)return null;const value=JSON.parse(text);return Number.isSafeInteger(value?.best)&&value.best>=0?value:null;}catch{return null;}};
        const primary=record(raw);let recovery=null;
        try{recovery=record(storage.getItem(templeRecoveryKey));}catch{}
        if(recovery&&(!primary||recovery.best>primary.best))return [id,{...summarize(id,recovery),label:'Recovered distance record',goal:'Original record preserved. Start a new run using your protected record.'}];
      }
      if (raw === null) return [id, fresh()];
      if (typeof raw !== 'string' || raw.length > 250_000) return [id, unavailable()];
      return [id, summarize(id, JSON.parse(raw))];
    } catch { return [id, unavailable()]; }
  }));
}

if (typeof window !== 'undefined') {
  window.ArcadeProgress = Object.freeze({keys, read});
  window.dispatchEvent(new Event('arcade:progress-ready'));
}
