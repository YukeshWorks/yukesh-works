const R=48000,N=2400;process.stderr.write('Listening\n');process.stdin.on('data',d=>process.stderr.write('CMD '+d)).on('end',()=>process.exit());
let k=0;const t0=Number(process.hrtime.bigint()/100n);
setInterval(()=>{while(t0+(k+1)*500000<Number(process.hrtime.bigint()/100n)){const b=Buffer.alloc(16+N*4);b.writeInt32LE(N*4,0);b.writeBigInt64LE(BigInt(t0+k*500000),4);b.writeInt32LE(R,12);for(let i=0;i<N;i++){const s=(k*N+i),v=(s%33600)<2400?Math.sin(s*.1)*16000|0:0;b.writeInt16LE(v,16+i*4);b.writeInt16LE(v,18+i*4)}process.stdout.write(b);k++}},10);
