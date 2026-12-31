'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vocab=new Map(require('./base.json'));
function file(voice,word){
  if(!vocab.has(word)||!/^[a-z]+$/.test(word)||!['local','gpt'].includes(voice))throw Error('无效的语音文件名');
  return path.join(__dirname,voice,word+'.mp3');
}
function isMP3(bytes){
  return bytes.length>800&&bytes.length<150000&&
    (bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224));
}
function readPack(voice){
  const clips={};
  for(const word of vocab.keys()){
    const target=file(voice,word);
    if(!fs.existsSync(target))continue;
    const data=fs.readFileSync(target);
    if(!isMP3(data))throw Error('语音文件异常 '+target);
    clips[word]=data.toString('base64');
  }
  return clips;
}
module.exports={file,vocab,isMP3,readPack};
