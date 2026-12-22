import urllib.request, re
html = urllib.request.urlopen("https://markermuse.app", timeout=30).read().decode("utf-8", "ignore")
print("len", len(html))
markers = sorted(set(re.findall(r'href="([^"]*/markers/[^"]*)"', html)))
sets = sorted(set(re.findall(r'href="([^"]*/sets/[^"]*)"', html)))
print("MARKERS", len(markers))
for m in markers:
    print(" ", m)
print("SETS", len(sets))
for s in sets:
    print(" ", s)
