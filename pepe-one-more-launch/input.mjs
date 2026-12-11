const leftKeys=new Set(['KeyA','ArrowLeft']);
const rightKeys=new Set(['KeyD','ArrowRight']);
const actions=new Set(['boost','left','right']);

// Independent sources stay held until their own release/cancel. Opposing
// steering cancels to neutral; releasing either side restores the other.
export class FlightInput {
  constructor(){this.keys=new Set();this.pointers=new Map();}
  key(code,held){
    if(code!=='Space'&&!leftKeys.has(code)&&!rightKeys.has(code))return;
    if(held)this.keys.add(code);else this.keys.delete(code);
  }
  pointer(id,action,held){
    if(!actions.has(action))return;
    if(held)this.pointers.set(id,action);
    else if(this.pointers.get(id)===action)this.pointers.delete(id);
  }
  clear(){this.keys.clear();this.pointers.clear();}
  get boost(){return this.keys.has('Space')||[...this.pointers.values()].includes('boost');}
  get steer(){
    const values=[...this.pointers.values()];
    const left=values.includes('left')||[...leftKeys].some(key=>this.keys.has(key));
    const right=values.includes('right')||[...rightKeys].some(key=>this.keys.has(key));
    return Number(right)-Number(left);
  }
}
