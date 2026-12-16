'use strict';

function advectRiverPoint(point,sideFlow,downstream,dt){
  // Sample midway through the step so advected points follow sharp bends.
  const vx=sideFlow(point.x,point.y);
  const middleX=point.x+vx*dt*.5,middleY=point.y+downstream*dt*.5;
  point.x+=sideFlow(middleX,middleY)*dt;
  point.y+=downstream*dt;
}
