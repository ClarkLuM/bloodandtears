import urllib.request, os
UA={"User-Agent":"BloodAndTearsGuildSite/1.0 (raid art for a guild fan site)"}
U={"barrow-082.jpg":"https://warcraft.wiki.gg/images/thumb/Raid_BarrowDeeps_082.jpg/1600px-Raid_BarrowDeeps_082.jpg",
 "barrow-083.jpg":"https://warcraft.wiki.gg/images/thumb/Raid_BarrowDeeps_083.jpg/1600px-Raid_BarrowDeeps_083.jpg",
 "barrow-104.jpg":"https://warcraft.wiki.gg/images/thumb/Raid_BarrowDeeps_104.jpg/1600px-Raid_BarrowDeeps_104.jpg",
 "barrow-077.jpg":"https://warcraft.wiki.gg/images/thumb/Raid_BarrowDeeps_077.jpg/1600px-Raid_BarrowDeeps_077.jpg",
 "barrow-079.jpg":"https://warcraft.wiki.gg/images/thumb/Raid_BarrowDeeps_079.jpg/1600px-Raid_BarrowDeeps_079.jpg",
 "hyjal-085.jpg":"https://www.warcrafttavern.com/wp-content/uploads/2026/09/wow_forever_announce_raid_hyjal_085.jpg",
 "hyjal-portal.webp":"https://www.warcrafttavern.com/wp-content/uploads/2026/12/hyjal-summit-raid-portal-entrance-wow-forever.webp"}
os.makedirs("rawart",exist_ok=True)
for n,u in U.items():
  try: open("rawart/"+n,"wb").write(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read());print("ok",n)
  except Exception as e: print("fail",n,e)
