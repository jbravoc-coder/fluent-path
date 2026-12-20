#!/usr/bin/env python3
"""Refresh the local VOA catalog with VOA-authored Ask a Teacher and learning articles.

Only ingest articles bearing a VOA Learning English byline, excluding agency
sources. Original audio stays hosted by VOA and is downloaded by Mini only
when a reading is selected. Existing bundled entries and word timings survive.
"""
import concurrent.futures, html, json, pathlib, re, urllib.request, xml.etree.ElementTree as ET
from html.parser import HTMLParser
ROOT=pathlib.Path(__file__).resolve().parents[1]
PATH=ROOT/'public/miniapps/speed-reader/data/voa.json'
FEEDS=['zti_qvl-vomx-tpekgvqr','zoroqql-vomx-tpeptpqq','z_gjqyl-vomx-tpevmrov']
HEADERS={'User-Agent':'Mozilla/5.0 (compatible; MiniReader/1.0)'}
def fetch(url):
 with urllib.request.urlopen(urllib.request.Request(url,headers=HEADERS),timeout=25) as response:return response.read().decode('utf-8')
class TextParser(HTMLParser):
 def __init__(self):super().__init__();self.inside=False;self.current=[];self.paras=[]
 def handle_starttag(self,tag,attrs):
  if tag=='p':self.inside=True;self.current=[]
 def handle_endtag(self,tag):
  if tag=='p' and self.inside:self.inside=False;self.paras.append(' '.join(''.join(self.current).split()))
 def handle_data(self,text):
  if self.inside:self.current.append(text)
def article(url):
 try:
  page=fetch(url)
  if 'id="article-content"' not in page:return None
  section=page.split('id="article-content"',1)[1].split('Words in This Story',1)[0]
  plain=re.sub('<[^>]*>',' ',section); plain=html.unescape(re.sub(r'\s+',' ',plain))
  if re.search(r'\b(Reuters|Associated Press|Agence France-Presse|AFP)\b',plain,re.I):return None
  if not re.search(r'(wrote|written|reported|produced|created)\s+(this|the)\s+(story|report|lesson|article).*?(Learning English|Voice of America|VOA)',plain,re.I):return None
  audio=re.search(r'<source\s+src="(https://voa-audio\.voanews\.eu/[^"?]+\.mp3)"',section)
  if not audio:return None
  title=html.unescape(re.search(r'<title>(.*?)</title>',page,re.S).group(1)).split(' - VOA')[0].strip()
  p=TextParser();p.feed(section)
  parts=[x for x in p.paras if x and x!='No media source currently available' and not re.fullmatch(r'[_\s]+',x)]
  text='\n\n'.join(parts);count=len(text.split())
  if count<40 or count>600:return None
  id=url.rstrip('/').split('/')[-1].replace('.html','')
  return {'id':id,'title':title,'text':text,'words':count,'cover':'/miniapps/speed-reader/media/voa/cover.svg','source':url,'credits':{'Source':'VOA Learning English'},'license':None,'audio':audio.group(1)}
 except Exception as e:
  print('Skipped',url,str(e),flush=True);return None
old=json.loads(PATH.read_text());known={i['source'] for i in old};urls=[]
for feed in FEEDS:
 try:
  doc=ET.fromstring(fetch('https://learningenglish.voanews.com/api/'+feed))
  urls.extend(item.findtext('link') for item in doc.findall('.//item') if item.findtext('link'))
 except Exception as e:print('Feed error',feed,str(e),flush=True)
# The public Ask a Teacher archive supplies older stories beyond the RSS feed.
for page in range(2, 7):
 try:
  archive=fetch('https://learningenglish.voanews.com/z/5535?p='+str(page))
  urls.extend('https://learningenglish.voanews.com'+html.unescape(link) for link in re.findall(r'href="(/a/[^"#]+)',archive))
 except Exception as e: print('Archive error',page,str(e),flush=True)
urls=list(dict.fromkeys(x for x in urls if x not in known and re.match(r'^https://learningenglish\.voanews\.com/a/',x)))
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
 for result in pool.map(article,urls):
  if result and result['title'].casefold() not in {i['title'].casefold() for i in old}:
   old.append(result);print('Added',result['words'],result['title'],flush=True)
PATH.write_text(json.dumps(old,ensure_ascii=False,indent=2)+'\n')
print('Total',len(old),'up to 150 words',sum(r['words']<=150 for r in old),'up to 300 words',sum(r['words']<=300 for r in old),flush=True)
