# Fabrique les fonds de carte par époque pour l'app.
# Source : https://github.com/aourednik/historical-basemaps (André Ourednik, GPL-3.0). Modifications : simplification, noms français, corrections ci-dessous.
import json,sys,hashlib,re,os
from shapely.geometry import shape,box,MultiPolygon,Polygon
from shapely.ops import unary_union
from shapely import make_valid,coverage_simplify,set_precision
SRC="histo/hb/geojson/world_%d.geojson"; OUT="v2/src/fonds"
FR={"United Kingdom of Great Britain and Ireland":"Royaume-Uni","United Kingdom":"Royaume-Uni","Kingdom of Ireland":"Irlande","Ireland":"Irlande","Spain":"Espagne","Morocco":"Maroc","Spanish Morocco":"Maroc espagnol","Austrian Empire":"Empire d'Autriche","Austria Hungary":"Autriche-Hongrie","Austro-Hungarian Empire":"Autriche-Hongrie","Austria":"Autriche","Hungary":"Hongrie","Ottoman Empire":"Empire ottoman","Ottoman Sultanate":"Empire ottoman","Algiers":"Régence d'Alger","Tunis":"Régence de Tunis","Tripolitania":"Tripolitaine","Cyrenaica":"Cyrénaïque","Egypt":"Égypte","Switzerland":"Suisse","Swiss Confederation":"Suisse","Helvetic Republic":"République helvétique","Belgium":"Belgique","Netherlands":"Pays-Bas","Dutch Republic":"Provinces-Unies","Batavian Republic":"République batave","Austrian Netherlands":"Pays-Bas autrichiens","Prussia":"Prusse","Brandenburg":"Prusse","Bavaria":"Bavière","Saxony":"Saxe","Baden":"Bade","Württemberg":"Wurtemberg","Hanover":"Hanovre","Palatinate":"Palatinat","Swabia":"Souabe et Franconie","Holy Roman Empire":"Saint-Empire","Polish–Lithuanian Commonwealth":"Pologne-Lituanie","Poland":"Pologne","Russian Empire":"Empire russe","Tsardom of Muscovy":"Russie","Russia":"Russie","Grand Duchy of Finland":"Finlande","Finland":"Finlande","Sweden":"Suède","Norway":"Norvège","Sweden–Norway":"Suède-Norvège","Denmark":"Danemark","Denmark-Norway":"Danemark-Norvège","Germany":"Allemagne","German Empire":"Empire allemand","North German Confederation":"Allemagne du Nord","East Prussia":"Prusse-Orientale","Italy":"Italie","Kingdom of Italy":"Italie","Papal States":"États pontificaux","Tuscany":"Toscane","Kingdom of Sardinia":"Royaume de Sardaigne","Sardinia-Piedmont":"Piémont-Savoie","Sardinia":"Sardaigne","Sicily":"Sicile","Kingdom of the Two Sicilies":"Deux-Siciles","Venetia":"Vénétie","Venice":"Venise","Lombardy":"Lombardie","Milan":"Milanais","Milano (Austria)":"Milanais","Genoa":"Gênes","Naples":"Naples","Greece":"Grèce","Serbia":"Serbie","Bosnia-Herzegovina":"Bosnie","Bosnia and Herzegovina":"Bosnie","Montenegro":"Monténégro","Romania":"Roumanie","Bulgaria":"Bulgarie","Albania":"Albanie","Yugoslavia":"Yougoslavie","Czechoslovakia":"Tchécoslovaquie","Czech Republic":"Tchéquie","Slovakia":"Slovaquie","Slovenia":"Slovénie","Croatia":"Croatie","Macedonia":"Macédoine","Ukraine":"Ukraine","Byelarus":"Biélorussie","White Russia":"Biélorussie","South Russia":"Russie","USSR":"URSS","Lithuania":"Lituanie","Latvia":"Lettonie","Estonia":"Estonie","Turkey":"Turquie","Republic of Turkey":"Turquie","Libya":"Libye","Libya (IT)":"Libye italienne","Syria":"Syrie","Syria (France)":"Syrie (mandat français)","Mesopotamia (GB)":"Irak (mandat britannique)","Mandatory Palestine (GB)":"Palestine (mandat britannique)","Israel":"Israël","Jordan":"Jordanie","Lebanon":"Liban","Iraq":"Irak","Persia":"Perse","Iran":"Iran","Saudi Arabia":"Arabie saoudite","Arabia":"Arabie","West Germany":"Allemagne de l'Ouest","East Germany":"Allemagne de l'Est","Germany (UK)":"Allemagne (zone britannique)","Germany (USA)":"Allemagne (zone américaine)","Germany (Soviet)":"Allemagne (zone soviétique)","Germany (France)":"Allemagne (zone française)","Saar Protectorate":"Sarre","Algeria":"Algérie","Algeria (FR)":"Algérie","Algeria (France)":"Algérie","Tunisia":"Tunisie","Morocco (France)":"Maroc","Malta":"Malte","Cyprus":"Chypre","Luxembourg":"Luxembourg","France":"France","Portugal":"Portugal","United States":"États-Unis","United States of America":"États-Unis","Canada":"Canada","Moldova":"Moldavie","Republic of Kraków":"Cracovie","Georgia":"Géorgie","Armenia":"Arménie","Azerbaijan":"Azerbaïdjan","Danzig":"Dantzig","Grand Duchy of Hesse":"Hesse","Electoral Hesse":"Hesse","Oldenburg":"Oldenbourg","Thuringia":"Thuringe","Brunswick":"Brunswick","Bin Shal":"Arabie","Tripolitana (UK Lybia)":"Tripolitaine","Cyraneica (UK Lybia)":"Cyrénaïque","Fezzan (Frech Lybia)":"Fezzan"}
# famille de couleur : une puissance et ses dépendances gardent la même teinte d'une époque à l'autre
TEINTE={"France":"fr","Allemagne":"de","Empire allemand":"de","Allemagne du Nord":"de","Prusse":"de","Prusse-Orientale":"de","Allemagne de l'Ouest":"de","Empire ottoman":"ot","Régence d'Alger":"ot","Régence de Tunis":"ot","Tripolitaine":"ot","Cyrénaïque":"ot","Turquie":"ot","Empire d'Autriche":"au","Autriche-Hongrie":"au","Autriche":"au","Pays-Bas autrichiens":"au","Italie":"it","Piémont-Savoie":"it","Royaume de Sardaigne":"it","Libye italienne":"it","Empire russe":"ru","Russie":"ru","URSS":"ru","Espagne":"es","Maroc espagnol":"es","Royaume-Uni":"uk","Belgique":"be","Suisse":"ch","Pologne":"pl","Pologne-Lituanie":"pl"}
def lire(y):
    o=[]
    for f in json.load(open(SRC%y))["features"]:
        if not f["geometry"] or not f["geometry"].get("coordinates"): continue
        g=make_valid(shape(f["geometry"])); g=unary_union([q for q in getattr(g,"geoms",[g]) if q.geom_type in("Polygon","MultiPolygon")])
        n=(f["properties"].get("NAME") or "").strip()
        if not g.is_empty: o.append([FR.get(n,n),g])
    return o
R={}
def base(y): R.setdefault(y,lire(y)); return [list(x) for x in R[y]]
def geo(y,n): return unary_union([g for m,g in base(y) if m==n])
def nommer(L,**k): return [[k.get(n.replace(" ","_").replace("'","_"),n),g] for n,g in L]
def retirer(L,z,sauf=()): return [[n,g if n in sauf or not g.intersects(z) else g.difference(z)] for n,g in L]
def poser(L,n,z):
    z=unary_union([p for p in getattr(z,"geoms",[z]) if p.geom_type=="Polygon"]); return retirer(L,z)+[[n,z]]
net=lambda g,d=.03:g.buffer(-d).buffer(d)
FP=" (protectorat français)"
def e1795():
    L=base(1800); z=unary_union([g for n,g in L if n in("Pays-Bas autrichiens","Luxembourg","France")]); return [x for x in L if x[0] not in("Pays-Bas autrichiens","Luxembourg","France")]+[["France",z.buffer(.01).buffer(-.01)]]
def e1815():
    from shapely.geometry import Point
    L=base(1815); T=[Point(5.15,52.15),Point(4.35,50.85),Point(4.5,50.5)]; I=[i for i,(n,g) in enumerate(L) if any(g.contains(t) for t in T)]
    return [x for i,x in enumerate(L) if i not in I]+[["Royaume des Pays-Bas",unary_union([L[i][1] for i in I])]]
def e1830():
    L=[["Pays-Bas" if n=="Royaume des Pays-Bas" else n,g] for n,g in e1815()]; L=poser(L,"Belgique",geo(1871,"Belgique")); return nommer(L,**{"Régence_d_Alger":"Algérie (conquête française)"})
def tunis(L): return poser(L,"Régence de Tunis",geo(1914,"Tunisie"))
def afn(L,a="Algérie française",t="Tunisie"+FP,m=None):
    return [[{"Algérie":a,"Tunisie":t,"Maroc":m or "Maroc"}.get(n,n),g] for n,g in L]
def alsace(): return net(unary_union([geo(1914,"Empire allemand"),Polygon([(5.95,49.47),(5.93,48.95),(6.2,48.88),(6.75,48.75),(7,49),(6.6,49.42)])]).intersection(geo(1880,"France")),.06)
def annexer(L):
    z=alsace(); L=retirer(L,z,("Allemagne",)); return [[n,g.union(z).buffer(.02).buffer(-.02) if n=="Allemagne" and g.contains(__import__("shapely").geometry.Point(10,51)) else g] for n,g in L]
def e1940():
    L=base(1938); z=alsace(); return afn(poser(L,"Alsace-Moselle (annexée)",z),m="Maroc"+FP)
E=[(1700,"La Flandre, le Hainaut et l'Alsace sont français depuis Louis XIV. Alger et Tunis dépendent de l'Empire ottoman.",lambda:base(1715)),
(1769,"La Corse vient de devenir française. Alger et Tunis, régences ottomanes, se gouvernent presque seules.",lambda:base(1783)),
(1795,"La France annexe la Belgique et le Luxembourg en 1795. Sous l'Empire, elle ira plus loin encore : ce fond s'arrête à 1800.",e1795),
(1815,"Après Waterloo, la France perd ses conquêtes. Belgique et Pays-Bas forment un seul royaume.",e1815),
(1830,"La France prend Alger en 1830 et Constantine en 1837. La Belgique devient indépendante.",e1830),
(1860,"Nice et la Savoie deviennent françaises. L'Italie s'unit à partir de 1861.",lambda:tunis(afn(base(1871)))),
(1871,"L'Allemagne annexe l'Alsace et la Moselle : Ribeauvillé, Wissembourg et Sarreguemines quittent la France.",lambda:tunis(afn(annexer(base(1880))))),
(1881,"La Tunisie passe sous protectorat français. L'Algérie est découpée en départements.",lambda:afn(annexer(base(1900)))),
(1912,"Le Maroc passe sous protectorat. De 1914 à 1918, le Nord et une partie de l'Aisne sont occupés.",lambda:afn(annexer([["Allemagne" if n=="Empire allemand" else n,g] for n,g in base(1914)]),m="Maroc"+FP)),
(1919,"L'Alsace et la Moselle redeviennent françaises. La Pologne renaît.",lambda:afn(base(1920),m="Maroc"+FP)),
(1923,"La Turquie remplace l'Empire ottoman.",lambda:[["URSS" if n in("Biélorussie","Ukraine","Russie") else n,g] for n,g in afn(base(1930),m="Maroc"+FP)]),
(1938,"L'Allemagne annexe l'Autriche, puis les Sudètes.",lambda:afn(base(1938),m="Maroc"+FP)),
(1940,"La France est occupée, l'Alsace et la Moselle annexées de fait. Ailleurs, les frontières dessinées sont celles d'avant la guerre.",e1940),
(1945,"L'Allemagne est partagée en quatre zones.",lambda:[[n+" (admin. britannique)" if n in("Tripolitaine","Cyrénaïque") else n,g] for n,g in afn(base(1945),m="Maroc"+FP)]),
(1949,"Deux Allemagnes se font face.",lambda:afn(base(1960),m="Maroc"+FP)),
(1956,"La Tunisie et le Maroc deviennent indépendants.",lambda:afn(base(1960),t="Tunisie")),
(1962,"L'Algérie devient indépendante.",lambda:base(1960)),
(1991,"L'Allemagne est réunie, l'URSS disparaît.",lambda:base(1994))]
Z=box(-26,16,62,66)
def polys(g): return [p for p in(getattr(g,"geoms",[g])) if p.geom_type=="Polygon"]
def coder(L):
    aire=lambda g:unary_union([p for p in getattr(g,'geoms',[g]) if p.geom_type in('Polygon','MultiPolygon')]); L=[(n,aire(g)) for n,g in L]; L=[(n,g) for n,g in L if not g.is_empty]
    m={}
    for n,g in L: m.setdefault(n,[]).append(g)
    L=[(n,unary_union(g) if n else unary_union(g)) for n,g in m.items()]
    G=[q for n,g in L for q in [g]]
    try: S=coverage_simplify([make_valid(g) for g in G],.035)
    except Exception as e: print("simplification simple",e); S=[g.simplify(.03) for g in G]
    o=[]
    for (n,_),g in zip(L,S):
        R_=[]
        for p in polys(make_valid(g)):
            loin=not p.intersects(Z)
            if loin: p=p.simplify(.35)
            if p.is_empty or p.area<(.6 if loin else .004): continue
            for q in polys(p): 
                rs=[[ [round(x*100),round(y*100)] for x,y,*_ in r.coords] for r in[q.exterior,*[i for i in q.interiors if Polygon(i).area>.02]]]
                out=[]
                for r in rs:
                    f=[]; a=b=0
                    for x,y in r[:-1]:
                        if f and x==a and y==b: continue
                        f+=[x-a,y-b]; a,b=x,y
                    if len(f)>=6: out.append(f)
                if out: R_.append(out)
        if not R_: continue
        gr=max((p for p in polys(g)),key=lambda p:p.area); c=gr.representative_point(); cc=gr.centroid
        if gr.contains(cc): c=cc
        b="fr" if re.search("franç|Algérie \\(conq|mandat fran|Fezzan",n) and "zone" not in n else "uk" if "britannique" in n and "zone" not in n else "de" if "annexée" in n or n.startswith("Allemagne") else TEINTE.get(n,"")
        o.append(dict(n=n,t=b,c=[round(c.x,1),round(c.y,1)],a=round(gr.area,1),p=R_))
    return sorted(o,key=lambda x:-x["a"])
if __name__=="__main__":
    os.makedirs(OUT,exist_ok=True); idx=[]
    for y,t,f in E:
        o=coder(f()); s=json.dumps(o,ensure_ascii=False,separators=(",",":")); open(f"{OUT}/{y}.json","w").write(s); idx.append((y,t)); print(y,len(o),len(s)//1024,"Ko",[x["n"] for x in o if x["a"]>8 and not x["n"]][:3])
    open(f"{OUT}/index.ts","w").write("// Fait par fonds.py. Données : historical-basemaps, André Ourednik, GPL-3.0.\nexport interface Pays { n: string; t: string; c: [number, number]; a: number; p: number[][][] }\nexport const EPOQUES: { an: number; dit: string; lire: () => Promise<Pays[]> }[] = [\n"+"".join(f"  {{ an: {y}, dit: {json.dumps(t,ensure_ascii=False)}, lire: () => import(\"./{y}.json\").then(m => m.default as unknown as Pays[]) }},\n" for y,t in idx)+"];\n")
