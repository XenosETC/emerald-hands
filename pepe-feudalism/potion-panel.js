import {canUsePotion,DRAUGHT_PRICE,INVENTORY_CAP,POTIONS} from './adventure.js';
import {drawItem} from './item-art.js';

function text(parent,tag,copy){
  const element=document.createElement(tag);
  element.textContent=copy;
  parent.append(element);
  return element;
}

export function renderPotions(parent,{state,battle,canBuy,button,act}){
  const shop=canBuy&&!battle;
  const full=state.inventory.length>=INVENTORY_CAP;
  const short=state.gold<DRAUGHT_PRICE;
  const section=document.createElement('section');
  section.className='potion-stocks';
  section.setAttribute('aria-label','Potions');
  const title=shop?'Town supplies':'Battle potions';
  text(section,'h3',title);
  const grid=document.createElement('div');
  grid.className='potion-grid';
  section.append(grid);

  for(const [id,item] of Object.entries(POTIONS)){
    const count=state.inventory.filter(key=>key===id).length;
    const row=document.createElement('article');
    row.className='card potion-stack';
    row.dataset.potion=id;
    grid.append(row);

    const image=document.createElement('canvas');
    image.width=128;image.height=140;
    image.setAttribute('aria-hidden','true');
    const g=image.getContext('2d');
    g.scale(2,2);
    drawItem(g,id);
    const copy=document.createElement('div');
    text(copy,'strong',item.name);
    const stat=item.stat.toUpperCase();
    text(copy,'b','+'+item.restore+' '+stat);
    text(copy,'span',count+' carried');
    row.append(image,copy);

    const name=item.name.toLowerCase();
    if(shop){
      button(row,'Buy '+name+' / '+DRAUGHT_PRICE+' gold',()=>act.buyDraught(id),full||short);
      const sell=button(row,'Sell one / '+item.value+' gold',()=>act.sell(state.inventory.indexOf(id)),!count);
      sell.setAttribute('aria-label','Sell '+name+' / '+item.value+' gold');
      sell.className='sell-draught';
    }else if(battle){
      button(row,'Drink '+name,()=>act.potion(id),!canUsePotion(state,battle,id));
    }
  }

  if(shop){
    text(section,'p',full?'Your satchel is full. Sell an item to make room.':
      short?'You need '+(DRAUGHT_PRICE-state.gold)+' more gold for a draught.':
        'Crown can drink potions in battle. Each bottle takes one satchel slot.');
  }else if(!battle){
    text(section,'p','Buy or sell draughts in a settlement. Drink them in battle.');
  }
  parent.append(section);
}
