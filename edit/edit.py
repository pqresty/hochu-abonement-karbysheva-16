"""Render landing film from Mixkit's Full HD sources at 30 fps. Usage: python3 edit.py [source_dir] [target_dir]"""
from pathlib import Path
import sys, subprocess
source = Path(sys.argv[1]) if len(sys.argv)>1 else Path.cwd()
target = Path(sys.argv[2]) if len(sys.argv)>2 else Path.cwd()
target.mkdir(parents=True,exist_ok=True)
# Source ID, first frame, count, horizontal origin of 1440x1080 crop.
shots=[
    (48556,  37,  96, '46'),
    (48557,  68,  65, '66'),
    (48560,  27, 132, '142'),
    (48549, 112, 114, '102-98*min(n/85,1)'),
    (48552,  55,  96, '448'),
    (48563,  26,  60, '288-1.6*n'),
    (48561,  72,  97, '336'),
]
assert sum(t[2] for t in shots)==660
command=['ffmpeg','-hide_banner','-loglevel','error','-y']
filters=[]
for i,(ident,first,count,offset) in enumerate(shots):
    video=source/f'{ident}-1080.mp4'
    command+=['-threads','2','-ss',str(first*1001/24000),'-i',str(video)]
    filters.append(f"[{i}:v]trim=end_frame={count},setpts=PTS-STARTPTS,crop=1440:1080:'{offset}':0[v{i}]")
filters.append(''.join(f'[v{i}]' for i in range(len(shots)))+
    "concat=n=7:v=1:a=0,settb=1/30,setpts=N,scale=1120:840:flags=lanczos,setsar=1,"+
    "eq=contrast=1.04:brightness=0.016:saturation=0.86:gamma=1.06,"+
    "colorbalance=rs=0.025:gs=0.01:bs=0.002:rm=0.026:gm=0.007:bm=-0.025:rh=0.015:bh=-0.035,"+
    "format=yuv420p[out]")
film=target/'reformer.mp4'
subprocess.run(command+['-filter_complex_threads','3','-filter_complex',';'.join(filters),'-map','[out]',
  '-an','-map_metadata','-1','-c:v','libx264','-preset','slow','-threads','6','-crf','20','-maxrate','2700k',
  '-bufsize','5400k','-g','60','-profile:v','high','-level','4.0','-r','30','-frames:v','660',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-movflags','+faststart',str(film)],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(film),'-frames:v','1','-c:v','libwebp','-quality','90',str(target/'cover.webp')],check=True)
# Still frames for the three benefits. Same color treatment as the film.
for ident,seek,x,name in [(48559,'6.0',192,'posture'),(48565,'8.35',0,'mobility'),(48561,'4.8',192,'balance')]:
    filt = ("crop=1728:1080:"+str(x)+":0,scale=864:540:flags=lanczos,"
            "eq=contrast=1.04:brightness=0.016:saturation=0.86:gamma=1.06,"
            "colorbalance=rs=0.025:gs=0.01:bs=0.002:rm=0.026:gm=0.007:bm=-0.025:rh=0.015:bh=-0.035")
    subprocess.run(['ffmpeg','-loglevel','error','-y','-ss',seek,'-i',str(source/f'{ident}-1080.mp4'),'-vf',filt,'-frames:v','1','-c:v','libwebp','-quality','85',str(target/(name+'.webp'))],check=True)
# Альтернатива для браузеров без декодера H.264.
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(film),'-an','-vf','scale=896:672:flags=lanczos','-c:v','libvpx-vp9','-pix_fmt','yuv420p','-b:v','0','-crf','30','-speed','4','-tile-columns','2','-row-mt','1','-g','60','-threads','6',str(target/'reformer.webm')], check=True)
