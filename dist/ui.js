'use strict';
// Overlays for the location list, help, privacy, the analytics choice and the iPhone install steps. They only
// show and hide panels; the game itself (game.js) is not involved except that choosing a location starts it.
const sheets=[...document.querySelectorAll('.sheet')];
let opener=null;
function openSheet(id,from){
  const sheet=document.getElementById(id);
  if(!sheet)return;
  opener=from??document.activeElement;
  for(const other of sheets)other.hidden=other!==sheet;
  document.getElementById('app').dataset.sheet=id;
  // The close button, or (for the analytics choice, which has none) the panel itself, so neither answer starts focused.
  (sheet.querySelector('[data-close]')??sheet.querySelector('.sheet-panel'))?.focus({preventScroll:true});
}
function closeSheets(){
  for(const sheet of sheets)sheet.hidden=true;
  delete document.getElementById('app').dataset.sheet;
  opener?.focus?.({preventScroll:true});opener=null;
}
// Every button that declares a dialog opens the sheet it controls: the places, help, the chapter's last
// card (Return to Chapter: the list of places) and, on iPhone and iPad only, Install game (install.js).
for(const element of document.querySelectorAll('button[aria-haspopup="dialog"][aria-controls]')){
  element.addEventListener('click',()=>openSheet(element.getAttribute('aria-controls'),element));
}
for(const sheet of sheets){
  sheet.addEventListener('click',event=>{
    if(event.target===sheet||event.target.closest('[data-close]'))closeSheets();
  });
}
// analytics.js opens the analytics choice on a first visit, and closes it once answered.
globalThis.GameSheets=Object.freeze({open:openSheet,close:closeSheets});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&sheets.some(sheet=>!sheet.hidden))closeSheets();});
// Picking a location closes the list.
document.getElementById('levels').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button&&!button.disabled)closeSheets();
});
