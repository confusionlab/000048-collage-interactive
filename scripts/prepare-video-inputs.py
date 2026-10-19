from pathlib import Path
import subprocess, urllib.request
from PIL import Image
from rembg import new_session, remove
clip=Path('assets/motion/pexels-8533913.mp4')
clip.parent.mkdir(parents=True,exist_ok=True)
if not clip.exists():
 urllib.request.urlretrieve('https://videos.pexels.com/video-files/8533913/8533913-hd_1920_1080_25fps.mp4',clip)
for folder in ['assets/video-frames','assets/video-masks']:Path(folder).mkdir(exist_ok=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-ss','1','-i',str(clip),'-frames:v','1','assets/motion/background.png'],check=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(clip),'-vf',"select='between(n,85,145)'",'-fps_mode','passthrough','assets/video-frames/frame-%03d.png'],check=True)
session=new_session('u2net_human_seg')
for p in sorted(Path('assets/video-frames').glob('*.png')):
 out=Path('assets/video-masks')/p.name
 if not out.exists():remove(Image.open(p),session=session).save(out)
print('Source footage and segmentation inputs ready.')
