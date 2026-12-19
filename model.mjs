import http from 'node:http'
import {getLlama,LlamaChatSession} from 'node-llama-cpp'
const llama=await getLlama({gpu:false,build:'never'})
const model=await llama.loadModel({modelPath:'/opt/lab-model/model.gguf'})
let busy=false
http.createServer(async(req,res)=>{
 if(req.method!=='POST'||!(Number(req.headers['content-length'])<=8192))return res.writeHead(400).end()
 if(busy)return res.writeHead(503).end()
 busy=true
 let ctx
 const stop=new AbortController()
 const timer=setTimeout(()=>stop.abort(),42000)
 res.on('close',()=>stop.abort())
 try{
  let body=''
  req.setEncoding('utf8')
  for await(const s of req)body+=s
  const {question,context}=JSON.parse(body)
  const prompt=context+'\n用户问题：'+question
  if(model.tokenize(prompt).length>1350)return res.writeHead(413).end()
  ctx=await model.createContext({contextSize:2048,threads:2})
  const session=new LlamaChatSession({contextSequence:ctx.getSequence(),systemPrompt:'你是大学实验助教。用中文简洁回答，控制在100字以内。根据当前实验类型解释给定结果，不虚构读数，不代替计算，不声称已执行操作。'})
  const answer=await session.prompt(prompt,{temperature:0.15,maxTokens:220,signal:stop.signal})
  if(!answer.trim())throw Error()
  res.end(JSON.stringify({answer:answer.trim()}))
 }catch{res.writeHead(503).end()}
 finally{clearTimeout(timer);await ctx?.dispose();busy=false}
}).listen(8722,'127.0.0.1')
