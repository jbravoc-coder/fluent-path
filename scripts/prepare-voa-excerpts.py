#!/usr/bin/env python3
"""Create short, attributed VOA excerpts and matching audio from the free catalog.

Requires faster-whisper (cached small English model) and imageio-ffmpeg. Timestamps
are automatic and approximate. The source catalog and original works remain intact.
"""
import json,pathlib,re,tempfile,subprocess,urllib.request,time,collections,unicodedata,difflib
import imageio_ffmpeg
from faster_whisper import WhisperModel
root=pathlib.Path(__file__).resolve().parents[1];path=root/'public/miniapps/speed-reader/data/voa.json';outdir=root/'public/miniapps/speed-reader/media/voa/excerpts';outdir.mkdir(parents=True,exist_ok=True)
items=json.loads(path.read_text());originals=[x for x in items if not x.get('excerpt')];output=originals[:];model=WhisperModel('small',device='cpu',compute_type='int8',local_files_only=True);ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
def norm(w):return ''.join(c for c in unicodedata.normalize('NFKC',w).casefold().replace('’',"'") if c.isalnum() or c=="'").strip("'")
with tempfile.TemporaryDirectory(prefix='mini-voa-') as tmp:
 for item in originals:
  t=time.time();words=item['text'].split();source=item.get('audio','')
  try:
   if source.startswith('/'):
    src=root/('public'+source)
   elif source.startswith('https://voa-audio.voanews.eu/'):
    src=pathlib.Path(tmp)/(item['id']+'.mp3')
    with urllib.request.urlopen(urllib.request.Request(source,headers={'User-Agent':'Mozilla/5.0'}),timeout=40) as response:
     if not response.headers.get_content_type().startswith('audio/'):raise ValueError('invalid audio MIME')
     src.write_bytes(response.read())
   else:continue
   marks=item.get('timings',[])
   if not marks:
    segments,_=model.transcribe(str(src),language='en',word_timestamps=True,beam_size=2,condition_on_previous_text=False,vad_filter=False)
    heard=[w for seg in segments for w in (seg.words or []) if w.end>w.start and norm(w.word)]
    matcher=difflib.SequenceMatcher(None,[norm(w) for w in words],[norm(w.word) for w in heard],autojunk=False)
    marks=[{'index':ix,'start':round(heard[iy].start,2),'end':round(heard[iy].end,2)} for op,i,j,k,l in matcher.get_opcodes() if op=='equal' for ix,iy in zip(range(i,j),range(k,l)) if heard[iy].probability>=.3]
   pos=0;part=0
   while pos<len(marks):
    start=marks[pos];limit=pos
    while limit+1<len(marks) and marks[limit+1]['end']-start['start']<=52 and marks[limit+1]['index']-start['index']<120:limit+=1
    if limit-pos<8:break
    for i in range(limit,max(pos+8,limit-35),-1):
     if re.search(r'[.!?][”’"\')\]]*$',words[marks[i]['index']]):limit=i;break
    end=marks[limit];start_word,end_word=start['index'],end['index']+1;excerpt=words[start_word:end_word]
    matched=[m for m in marks[pos:limit+1] if start_word<=m['index']<end_word]
    if len(excerpt)<15 or len(matched)/len(excerpt)<.75:pos=limit+1;continue
    start_time=max(0,start['start']-.15);end_time=end['end']+.15;part+=1;id=f"{item['id']}-p{part:02d}";file=outdir/(id+'.mp3')
    cmd=[ffmpeg,'-nostdin','-loglevel','error','-y','-ss',str(start_time),'-i',str(src),'-t',str(end_time-start_time),'-map','0:a:0','-codec:a','libmp3lame','-b:a','64k',str(file)]
    subprocess.run(cmd,check=True,timeout=40)
    rec={**item,'id':id,'groupId':item['id'],'title':f"{item['title']} · Part {part}",'text':' '.join(excerpt),'words':len(excerpt),'audio':f'/miniapps/speed-reader/media/voa/excerpts/{id}.mp3','timings':[{'index':m['index']-start_word,'start':round(max(0,m['start']-start_time),2),'end':round(max(0,m['end']-start_time),2)} for m in matched],'excerpt':True,'timingMethod':'Automatically aligned to the original recording; approximate.','timingCoverage':round(len(matched)/len(excerpt),3)}
    output.append(rec);pos=limit+1
   print(item['title'],'excerpts',part,'seconds',round(time.time()-t,1),flush=True)
   path.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
  except Exception as e:print('Failed',item['title'],str(e),flush=True)
print('TOTAL',len(output),'short',sum(x['words']<=150 for x in output),'sources',len(originals),flush=True)
