import {GOODS,CAPACITY} from './economy.js';

// Closing balances are historical. They never overwrite spendable stock or gold.
// Gold covers everything between two war turns, including time spent in town.
const goods=Object.keys(GOODS);
export const LEDGER_LIMIT=9;
export function balance(s){
 const line={turn:s.war?.turn??0,gold:s.gold};
 for(const id of goods)line[id]=s.economy?.stock?.[id]??0;
 return line;
}
function valid(n){return Number.isSafeInteger(n)&&n>=0;}
export function hydrateLedger(s){
 const now=balance(s),rows=[];
 if(Array.isArray(s.ledger)){
  for(const row of s.ledger.slice(-LEDGER_LIMIT)){
   if(!row||!valid(row.turn)||row.turn>now.turn||row.turn<=(rows.at(-1)?.turn??-1)||
      !valid(row.gold)||!goods.every(id=>valid(row[id])&&row[id]<=CAPACITY))continue;
   rows.push(Object.fromEntries(Object.keys(now).map(key=>[key,row[key]])));
  }
 }
 if(rows.at(-1)?.turn!==now.turn)rows.push(now);
 return s.ledger=rows.slice(-LEDGER_LIMIT);
}
export function closeLedger(s){
 if(!s.ledger?.length)return hydrateLedger(s);
 if(s.ledger.at(-1).turn===s.war.turn)return;
 s.ledger=[...s.ledger,balance(s)].slice(-LEDGER_LIMIT);
}
export function changes(s){
 const rows=[...s.ledger,balance(s)];
 return rows.slice(1).map((row,i)=>({
  turn:row.turn,balance:row.gold,
  delta:Object.fromEntries(['gold',...goods].map(key=>[key,row[key]-rows[i][key]]))
 })).reverse();
}
