#!/usr/bin/env python3
"""Generate local, approximate word timestamps for the bundled English recordings."""
import json, re, difflib, unicodedata, pathlib, sys, time
from faster_whisper import WhisperModel
root=pathlib.Path(__file__).resolve().parents[1]
model=WhisperModel('small',device='cpu',compute_type='int8',local_files_only=True)
def normalize(word):
 return ''.join(c for c in unicodedata.normalize('NFKC',word).casefold().replace('’',"'") if c.isalnum() or c=="'").strip("'")
for name in ['storybooks','voa']:
 path=root/f'public/miniapps/speed-reader/data/{name}.json'
 entries=json.loads(path.read_text())
 for item in entries:
  if not item.get('audio'): continue
  if item.get('timings'):continue
  started=time.time(); words=item['text'].split(); normalized=[normalize(w) for w in words]
  segments,_=model.transcribe(str(root/('public'+item['audio'])),language='en',word_timestamps=True,beam_size=2,condition_on_previous_text=False,vad_filter=False)
  heard=[w for seg in segments for w in (seg.words or []) if w.end>w.start and normalize(w.word)]
  match=difflib.SequenceMatcher(None,normalized,[normalize(w.word) for w in heard],autojunk=False)
  marks=[]
  for op,i,j,k,l in match.get_opcodes():
   if op=='equal':
    for ix,iy in zip(range(i,j),range(k,l)):
     w=heard[iy]
     if w.probability>=0.3:marks.append({'index':ix,'start':round(w.start,2),'end':round(w.end,2)})
  # Avoid falsely claiming complete coverage; marks remain partial where text differs.
  item['timings']=marks
  item['timingMethod']='Automatic speech recognition; word timings are approximate.'
  item['timingCoverage']=round(len(marks)/len(words),3)
  path.write_text(json.dumps(entries,ensure_ascii=False,indent=2)+'\n')
  print(name,item['id'],'words',len(words),'matched',len(marks),'coverage',item['timingCoverage'],'seconds',round(time.time()-started,1),flush=True)
