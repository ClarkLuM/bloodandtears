import urllib.request, os
UA={"User-Agent":"BloodAndTearsGuildSite/1.0 (raid art for a guild fan site)"}
U={"clark-1.jpg":"https://pbs.twimg.com/media/HZIJ8iIX0AAjCsR?format=jpg&name=large",
   "clark-2.jpg":"https://pbs.twimg.com/media/HZIJ7xcXkAAL6pJ?format=jpg&name=large"}
os.makedirs("rawart",exist_ok=True)
for n,u in U.items():
  try: open("rawart/"+n,"wb").write(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read());print("ok",n)
  except Exception as e: print("fail",n,e)
