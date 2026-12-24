/* Turns the packed 3D files into numbers the graphics chip can use. Runs in its own thread, so the page keeps moving. */
const S=2.1/32767,F=19;
async function unpack({n,kind,v,i}){const r=await fetch('a/'+n+'.json');if(!r.ok)throw Error(n);const t=atob((await r.json()).b64),u=new Uint8Array(t.length);for(let k=0;k<t.length;k++)u[k]=t.charCodeAt(k);const b=u.buffer;if(kind==='raw')return{buf:b};
 const f=kind==='person'?F:3,P=new Int16Array(b,0,v*f*3),N=new Int8Array(b,v*f*6,v*f*3),o=v*f*9,uv=new Uint16Array(b.slice(o,o+v*4)),index=new Uint16Array(b.slice(o+v*4,o+v*4+i*2)),pos=new Float32Array(v*3),nor=new Float32Array(v*3);
 for(let k=0;k<v*3;k++){pos[k]=P[k]*S;nor[k]=N[k]/127}
 if(kind==='person'){const pose=new Float32Array(v*f*4);for(let k=0;k<v*f;k++){pose[k*4]=P[k*3]*S;pose[k*4+1]=P[k*3+1]*S;pose[k*4+2]=P[k*3+2]*S;pose[k*4+3]=(N[k*3]+128)*65536+(N[k*3+1]+128)*256+N[k*3+2]+128}return{pos,nor,uv,index,pose}}
 const d=(A,s,k,B)=>{const O=new Float32Array(v*3),q=k*v*3;for(let j=0;j<v*3;j++)O[j]=A[q+j]*s-B[j];return O};return{pos,nor,uv,index,p1:d(P,S,1,pos),p2:d(P,S,2,pos),n1:d(N,1/127,1,nor),n2:d(N,1/127,2,nor)}}
if(typeof document==='undefined')onmessage=async({data:q})=>{try{const o=await unpack(q);postMessage({id:q.id,o},Object.values(o).map(x=>x.buffer||x))}catch(e){postMessage({id:q.id,err:String(e)})}};
else self.unpack=unpack;
