// Gate widths and crossings are measured in the same x/z plane as the pilot.
export const FLIGHT_EDGE=.94;
export const PILOT_START_Z=.20;
export const RELAY_HALF=.20;
export const RELAY_INLET=.235;
export const ARCHIVE_HALF=.25;
export const RETREAT_EDGE=.89;
export const MOON_EDGE=.105;

// Signed distances are pilot.z minus the moving gate's z at the ends of a step.
export function crossingX(x0,x1,d0,d1){
  if(d0*d1>0)return null;
  if(d0===d1)return d0===0?x1:null;
  return x0+(x1-x0)*d0/(d0-d1);
}

export function archiveGateZ(row){
  return row.z-.025;
}
