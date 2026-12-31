export function getResidentSquareContainRect(size,width,height){
 const dimension=Number(size),sourceWidth=Number(width),sourceHeight=Number(height);
 if(!Number.isFinite(dimension)||dimension<=0||!Number.isFinite(sourceWidth)||sourceWidth<=0||!Number.isFinite(sourceHeight)||sourceHeight<=0)throw new RangeError('Square image dimensions must be positive finite numbers.');
 const scale=Math.min(dimension/sourceWidth,dimension/sourceHeight);
 const drawWidth=Math.max(1,sourceWidth*scale),drawHeight=Math.max(1,sourceHeight*scale);
 return {x:(dimension-drawWidth)/2,y:(dimension-drawHeight)/2,width:drawWidth,height:drawHeight};
}
