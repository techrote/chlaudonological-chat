// Fixed response only; independent of STRINGWORK-001. Stop with Ctrl+C.
import http from "node:http";
let count=0;
const server=http.createServer((req,res)=>{
  if (req.method!=="GET" || req.url!=="/probe") {
    res.writeHead(404); res.end(); return;
  }
  console.log(new Date().toISOString(),"GET /probe",++count);
  res.writeHead(200,{"Content-Type":"text/plain","Cache-Control":"no-store"});
  res.end("CHLAUDO-DESKTOP-PROBE");
});
server.on("error",error=>{console.error(error.message);process.exitCode=1;});
server.listen(18787,"127.0.0.1",()=>console.log("Fixture http://127.0.0.1:18787/probe"));
