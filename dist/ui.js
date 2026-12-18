'use strict';
// Overlays for the location list, settings and help. They only show and hide panels; the
// game itself (game.js) is not involved except that choosing a location starts it.
const sheets=[...document.querySelectorAll('.sheet')];
let opener=null;
function openSheet(id,from){
  const sheet=document.getElementById(id);
  if(!sheet)return;
  opener=from??document.activeElement;
  for(const other of sheets)other.hidden=other!==sheet;
  document.getElementById('app').dataset.sheet=id;
  sheet.querySelector('[data-close]')?.focus({preventScroll:true});
}
function closeSheets(){
  for(const sheet of sheets)sheet.hidden=true;
  delete document.getElementById('app').dataset.sheet;
  opener?.focus?.({preventScroll:true});opener=null;
}
// The chapter's last card offers the way back to the chapter: its list of places.
for(const [button,sheet] of [['open-levels','levels-sheet'],['open-settings','settings-sheet'],['open-help','help-sheet'],['return-chapter','levels-sheet']]){
  const element=document.getElementById(button);
  element?.addEventListener('click',()=>openSheet(sheet,element));
}
for(const sheet of sheets){
  sheet.addEventListener('click',event=>{
    if(event.target===sheet||event.target.closest('[data-close]'))closeSheets();
  });
}
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&sheets.some(sheet=>!sheet.hidden))closeSheets();});
// Picking a location (or the opening replay) closes the list.
document.getElementById('levels').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button&&!button.disabled)closeSheets();
});
document.getElementById('replay-intro').addEventListener('click',closeSheets);
