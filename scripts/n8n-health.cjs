fetch('http://host.docker.internal:3847/health',{signal:AbortSignal.timeout(20000)}).then(async response=>{
 const h=await response.json();if(!response.ok||h.service!=='success-story-studio-bridge'||!h.ready)process.exitCode=1;
}).catch(()=>{process.exitCode=1;});
