/* The hands. w/h are image pixels. pts: [u, v, axis in degrees pointing at the fingertip, half-width as a share of w].
   dir is the way the whole arm points, from wrist to fingers. */
const HANDS = {
  nara:   {w:535,h:1176,dir:-90, pts:{a:[.14,.25,-90,.085],b:[.39,.2,-90,.085],c:[.75,.2,-90,.085],p:[.5,.62,-90,.5]},
    name:'Hand of Buddha',from:'Japan, late 700s',of:'Wood',at:'Cleveland Museum of Art',url:'https://clevelandart.org/art/1956.126'},
  gilt:   {w:389,h:1442,dir:-90, pts:{f:[.53,.1,-90,.215],t:[.88,.17,-65,.07],p:[.55,.335,-90,.2]},
    name:'Arm reliquary of the Apostles',from:'Hildesheim, Germany, around 1190',of:'Gilt silver, enamel and oak',at:'Cleveland Museum of Art',url:'https://clevelandart.org/art/1930.739'},
  silver: {w:459,h:1121,dir:-90, pts:{f:[.755,.13,-90,.17],p:[.66,.66,-90,.25],m:[.6,.36,-90,.33]},
    name:'Arm reliquary of Saint Pantaleon',from:'Rhineland, Germany, 1200s',of:'Silver, gilt and crystal',at:'Walters Art Museum',url:'https://art.thewalters.org/object/57.688/'},
  marble: {w:864,h:552,dir:33, pts:{a:[.83,.67,40,.055],b:[.86,.42,28,.06],m:[.8,.55,33,.2]},
    name:'Fragment of a right hand',from:'Greek, perhaps Alexandria, around 50 BCE',of:'Marble',at:'Cleveland Museum of Art',url:'https://clevelandart.org/art/1965.24.b'},
  apollo: {w:1099,h:541,dir:160, pts:{a:[.27,.74,112,.045],b:[.06,.69,185,.036],m:[.25,.66,120,.12]},
    name:'Left forearm of the Cleveland Apollo',from:'Greek, around 350 to 200 BCE',of:'Bronze',at:'Cleveland Museum of Art',url:'https://clevelandart.org/art/2004.30.b'},
  athena: {w:1121,h:703,dir:172, pts:{t:[.14,.72,175,.024],l:[.13,.93,175,.022],m:[.2,.83,175,.075]},
    name:'Arm and hand of Athena',from:'Roman',of:'Bronze',at:'The Metropolitan Museum of Art',url:'https://www.metmuseum.org/art/collection/search/248758'},
  sabazios:{w:1040,h:303,dir:180, pts:{f:[.13,.34,180,.075],m:[.3,.42,180,.12]},
    name:'Votive hand of Zeus Sabazios',from:'Roman, 1 to 200 CE',of:'Bronze',at:'Cleveland Museum of Art',url:'https://clevelandart.org/art/1970.95'},
  steel:  {w:1003,h:911,dir:45, pts:{i:[.835,.82,70,.05],t:[.56,.83,52,.06],m:[.8,.7,60,.16]},
    name:'Prosthetic left hand',from:'Europe, late 1500s',of:'Steel',at:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/116491'},
  iron:   {w:1104,h:743,dir:158, pts:{a:[.1,.725,155,.024],d:[.15,.92,160,.024],m:[.15,.82,158,.095]},
    name:'Prosthetic left hand and arm',from:'Germany, around 1600 to 1630',of:'Iron',at:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/116494'},
  terra:  {w:781,h:694,dir:200, pts:{r:[.88,.45,-90,.11],m:[.59,.45,-90,.12]},
    name:'Fragment of a hand',from:'Cyprus, 400s to 300s BCE',of:'Terracotta',at:'The Metropolitan Museum of Art',url:'https://www.metmuseum.org/art/collection/search/241016'},
  flower: {w:837,h:666,dir:38, pts:{f:[.92,.62,-84,.07],t:[.67,.62,45,.07],m:[.75,.65,40,.2]},
    name:'Right hand holding a flower',from:'Cyprus, 300s to 200s BCE',of:'Limestone',at:'The Metropolitan Museum of Art',url:'https://www.metmuseum.org/art/collection/search/244060'},
  quartz: {w:1102,h:451,dir:182, pts:{f:[.13,.55,180,.17],w:[.6,.58,180,.14]},
    name:'Left hand with the names of the Aten',from:'Amarna, Egypt, around 1347 to 1330 BCE',of:'Red quartzite',at:'The Metropolitan Museum of Art',url:'https://www.metmuseum.org/art/collection/search/549365'},
  borneo: {w:1007,h:417,dir:178, pts:{f:[.13,.52,180,.13],t:[.24,.12,-125,.04]},
    name:'Forearm and hand, palm raised',from:'Kalimantan, Indonesia, 700s',of:'Bronze',at:'The Metropolitan Museum of Art',url:'https://www.metmuseum.org/art/collection/search/39276'},
  lincolnL:{w:374,h:478,dir:90, pts:{f:[.5,.8,90,.4],i:[.27,.82,90,.1],p:[.55,.14,90,.3]},
    name:'Cast of Abraham Lincoln\u2019s hand',from:'Chicago, cast from life in 1860',of:'Bronze',at:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/566'},
  smile:  {w:580,h:961,dir:-90, pts:{l:[.075,.345,-95,.055],r:[.93,.335,-80,.055]},
    name:'Smiling figure with hands raised',from:'Veracruz, Mexico, 600 to 900',of:'Ceramic and pigment',at:'Art Institute of Chicago',url:'https://www.artic.edu/artworks/224587'},
  dogon:  {w:234,h:1336,dir:-90, pts:{r:[.85,.12,-90,.085],l:[.07,.27,-93,.05]},
    name:'Male figure with raised arms',from:'Dogon, Mali',of:'Wood',at:'The Metropolitan Museum of Art',url:'https://commons.wikimedia.org/wiki/File:Male_Figure_with_Raised_Arms_MET_DP302219.jpg'},
  peru:   {w:1055,h:564,dir:180, pts:{c:[.23,.36,-80,.13],m:[.3,.6,180,.1],s:[.26,.87,95,.095]},
    name:'Vessel in the form of a hand holding a cup',from:'Peru',of:'Ceramic',at:'The Metropolitan Museum of Art',url:'https://commons.wikimedia.org/wiki/File:Vessel,_Hand_with_Kero_MET_1979.206.1096_a.jpg'}
};

/* One line of handwriting. x-height is 1, baseline 0, y goes up. Each letter hands over to the next. */
const GLYPH = {
 t:{w:1.0,p:[[-.1,.5],[.12,.1],[.24,.02],[.33,.2],[.44,.9],[.54,1.6],[.5,1.8],[.4,1.68],[.33,1.36],[.12,1.2],[.0,1.12],[.1,1.02],[.5,1.1],[.95,1.16]]},
  T:{w:1.05,p:[[.1,.2],[.3,.8],[.45,1.5],[.47,1.78],[.36,1.8],[.28,1.5],[.12,1.26],[-.02,1.14],[.08,1.03],[.45,1.08],[.8,1.14],[1.1,1.24]]},
  a:{w:1.2,p:[[.55,1.06],[.22,.88],[.06,.45],[.24,.03],[.56,.14],[.78,.6],[.86,.98],[.96,1.0],[.97,.75],[.94,.25],[1.06,.0],[1.24,.14]]},
  k:{w:1.12,p:[[.18,.5],[.4,1.3],[.53,1.95],[.43,2.22],[.28,2.0],[.24,1.2],[.21,.2],[.27,.0],[.35,.2],[.46,.75],[.7,1.05],[.9,.88],[.74,.6],[.5,.55],[.66,.28],[.88,.02],[1.12,.1]]},
  e:{w:1.0,p:[[.2,.3],[.52,.52],[.68,.82],[.5,1.03],[.25,.86],[.16,.45],[.34,.04],[.66,.02],[.9,.22]]},
  i:{w:.74,p:[[.14,.4],[.28,.9],[.37,1.03],[.45,.88],[.42,.3],[.53,.02],[.74,.14]]},
  f:{w:1.0,p:[[.14,.3],[.42,1.0],[.64,1.75],[.6,2.2],[.42,2.22],[.31,1.7],[.28,.7],[.26,-.3],[.34,-.8],[.52,-.8],[.56,-.42],[.38,-.02],[.56,.06],[.86,.16]]},
  r:{w:.98,p:[[.1,.35],[.24,.9],[.33,1.16],[.45,1.02],[.68,.99],[.77,.8],[.69,.3],[.8,.02],[1.0,.1]]},
  o:{w:1.04,p:[[.08,.35],[.16,.8],[.44,1.03],[.76,.8],[.78,.3],[.48,.0],[.17,.2],[.14,.68],[.4,1.0],[.72,.97],[1.0,.93]]},
  m:{w:1.62,p:[[.13,1.0],[.25,.84],[.24,.2],[.3,.0],[.38,.2],[.45,.7],[.62,1.04],[.77,.84],[.76,.2],[.82,.0],[.9,.2],[.97,.7],[1.13,1.04],[1.29,.82],[1.26,.26],[1.4,.0],[1.6,.12]]}};

/* DYE colours, in order of play. */
const DYE = { madder:'#a81d1a', pine:'#0b5140', indigo:'#1f3272', walnut:'#3b2219', weld:'#8a6200', cochineal:'#a3104a', moss:'#3c5a16', woad:'#1c6386', logwood:'#43213f', madder2:'#a81d1a' };

const C = (h,p,x,y,size,rot,flip,from,o) => Object.assign({h,p,x,y,size,rot,flip:!!flip,from},o||{});
/* Path steps: L = loop over a finger, B = pass behind the hand, U = wide loop round a hand, P = free point. */
const L=(i,k)=>({t:'loop',i,k:k||0}), B=(i,k)=>({t:'back',i,k:k||0}), V=(i,o)=>Object.assign({t:'u',i},o), P=(f,z)=>({t:'pt',f,z});

/* Closed paths follow Jayne, String Figures (1906), pp. 324-336. */
const CRADLE = [L(3),B(0,-1),B(0,.6),B(1,.6),B(1,-1),L(2),B(1,-2.6),B(1,2),B(0,2),B(0,-2.6)];
const BED    = [L(1),B(2,1),B(3,1),L(0),L(2,-1),B(1,1),B(0,1),L(3,-1)];

const FIGS = [
 { id:'take-it-from-me', name:'Take it from me', dye:DYE.madder, script:true, root:0,
   also:'Pull the string, anywhere you like',
   text:'Cat\u2019s cradle is played with one loop of string and two people.\nPull it.',
   path:[L(0),{t:'script',l:0},L(1),{t:'script',l:1}],
   land:{ hands:[C('nara','c',.155,.31,1.06,-7,0,'l'),C('gilt','f',.872,.3,1.62,7,0,'r')], script:[.215,.425,.575], two:.275, story:{x:.5,y0:.84,y1:.985,al:'c',even:1,max:760,fs:[27,18]} },
   port:{ hands:[C('nara','c',.12,.2,.95,-10,0,'l'),C('gilt','f',.94,.6,1.25,9,0,'r')], script:[.17,.29,.72], w2:.6, two:.165, thin:.74, story:{x:.44,y0:.76,y1:.98,al:'c',even:1,max:300,fs:[24,17]} } },

 { id:'cradle', name:'Cradle', dye:DYE.pine, root:-3,
   also:'Cover for a hearse in Korea, water in Brabant',
   text:'In Korea this same figure is called a cover for a hearse. More than 10,000 years ago, in what is now New Mexico, someone walked across nearly a mile of wet mud with a toddler on one hip. Here and there, small footprints appear beside the large ones. Then they stop. The child has been picked up again.',
   path:CRADLE, z:[.35,0,.55,0,.75,.5,0,.25,0,.9],
   grab:[{s:[0,4],d:[0,-1]},{s:[9,5],d:[0,1]}],
   land:{ hands:[C('nara','p',.105,.66,1.06,-5,0,'l'),C('gilt','p',.9,.585,1.62,6,0,'r'),{ref:0,p:'c'},{ref:1,p:'f'}],
     disp:[{t:'CRADLE',ax:'x',x:[.235,.8],seed:[[.2,.12],[.85,.12]],top:.028}], story:{x:.5,y0:.755,y1:.985,al:'l',max:780,fs:[25,17]} },
   port:{ hands:[C('nara','p',.06,.43,.86,-6,0,'l'),C('gilt','p',.95,.43,1.2,6,0,'r'),{ref:0,p:'c'},{ref:1,p:'f'}],
     disp:[{t:'CRADLE',ax:'x',x:[.22,.84],seed:[[.2,.06],[.85,.06]],top:.02}], story:{x:.5,y0:.565,y1:.985,al:'l',max:350,fs:[21,15.5]} } },

 { id:'soldiers-bed', name:'Soldier\u2019s Bed', dye:DYE.indigo, root:5,
   also:'Chessboard in Korea, a mountain cat in Japan, scissors in France',
   text:'At Man Bac in Vietnam, almost 4,000 years ago, a teenage boy became paralysed. He lived for at least ten more years. He could barely move his arms. Every day of those years, someone fed him, washed him and turned him over.',
   path:BED, z:[.35,.2,.55,.3,.75,.2,.95,.3],
   grab:[{s:[0,2],d:[-1,0]},{s:[4,6],d:[1,0]}],
   land:{ hands:[C('steel','i',.2,.2,.74,-14,0,'t'),C('iron','m',.835,.17,.86,-20,0,'r'),C('borneo','f',.2,.86,.74,-14,1,'l'),C('marble','m',.83,.86,.5,-8,1,'r')],
     disp:[{t:'SOLDIER\u2019S',ax:'x',x:[.213,.408],seed:[[.2,.52],[.52,.52]]},{t:'BED',ax:'x',x:[.6,.812],seed:[[.52,.52],[.82,.52]]}], story:{x:.505,y0:.585,y1:.888,al:'c',max:760,fs:[25,16]} },
   port:{ hands:[C('steel','i',.16,.1,.62,-12,0,'t'),C('iron','m',.87,.09,.74,-24,0,'r'),C('borneo','f',.15,.58,.62,-16,1,'l'),C('marble','m',.87,.58,.44,-6,1,'r')],
     disp:[{t:'SOLDIER\u2019S',ax:'x',x:[.255,.77],seed:[[.2,.1],[.8,.1]]},{t:'BED',ax:'x',x:[.27,.72],seed:[[.25,.565],[.75,.565]]}], story:{x:.5,y0:.65,y1:.985,al:'l',max:350,fs:[21,15.5]} } },

 { id:'candles', name:'Candles', dye:DYE.walnut, root:-2,
   also:'Chopsticks in Korea, a mirror in Denmark, a zither in Japan',
   text:'On the ceiling of Rouffignac cave, in France, there are lines drawn by fingers in soft clay. The fingers were tiny. One of the artists was about three years old, and the ceiling was too high for a child to reach. Someone lifted them up. It was dark down there, so someone must have held the light.',
   path:[V(0,{a:-1,b:1}),V(2,{a:1,b:-1}),B(0,-1.5),B(1,1.5),V(3,{a:1,b:-1}),V(1,{a:-1,b:1}),B(3,1.5),B(2,-1.5)], z:[.5,.35,-.2,.35,.6,.5,-.2,.6],
   grab:[{s:[0],d:[-1,0]},{s:[4],d:[1,0]}],
   land:{ hands:[C('apollo','m',.135,.12,.74,-42,0,'t',{sp:.075}),C('quartz','f',.645,.1,.7,-84,0,'t',{sp:.075}),C('silver','m',.15,.88,.8,-4,0,'b',{sp:.075}),C('dogon','r',.655,.86,1.5,3,0,'b',{sp:.075})],
     disp:[{t:'CANDLES',ax:'y',y:[.15,.84],seed:[[.4,.05],[.4,.95]]}], story:{x:.84,y0:.2,y1:.95,al:'l',max:330,fs:[24,17],va:.5} },
   port:{ hands:[C('apollo','m',.13,.08,.62,-42,0,'t',{sp:.06}),C('quartz','f',.87,.07,.6,-84,0,'t',{sp:.06}),C('silver','m',.12,.53,.52,0,0,'l',{sp:.06,to:-28}),C('dogon','r',.87,.53,.86,3,0,'b',{sp:.06})],
     disp:[{t:'CAN',ax:'y',y:[.108,.3],seed:[[.5,.1],[.5,.31]]},{t:'DLES',ax:'y',y:[.316,.508],seed:[[.5,.31],[.5,.52]]}], story:{x:.3,y0:.6,y1:.985,al:'l',max:232,fs:[19,14.5],bot:1} } },

 { id:'manger', name:'Manger', dye:DYE.weld, root:3,
   also:'The cradle again, upside down',
   text:'About 3,000 years ago, potters in central Europe were making little spouted cups for babies. Some are shaped like animals, with ears and feet. Three that were tested still held traces of milk. Milk does not need ears. Somebody wanted the baby to laugh.',
   path:CRADLE, z:[.35,0,.55,0,.75,.5,0,.25,0,.9],
   grab:[{s:[0,4],d:[0,-1]},{s:[9,5],d:[0,1]}],
   land:{ hands:[C('athena','m',.185,.17,1.02,-6,1,'l'),C('peru','c',.84,.17,.72,8,0,'r'),C('lincolnL','i',.165,.86,.42,152,0,'b'),C('flower','t',.86,.84,.62,196,0,'r')],
     disp:[{t:'MANGER',ax:'x',x:[.258,.762],seed:[[.2,.965],[.85,.965]],bot:.975}], story:{x:.5,y0:.145,y1:.5,al:'c',max:820,fs:[30,16]} },
   port:{ hands:[C('athena','m',.14,.1,.9,-6,1,'l'),C('peru','c',.86,.1,.62,8,0,'r'),C('lincolnL','i',.07,.57,.3,152,0,'l'),C('flower','t',.95,.57,.42,196,0,'r')],
     disp:[{t:'MANGER',ax:'x',x:[.2,.745],seed:[[.1,.58],[.9,.58]],bot:.6}], story:{x:.5,y0:.66,y1:.985,al:'l',max:350,fs:[21,15.5]} } },

 { id:'diamonds', name:'Diamonds', dye:DYE.cochineal, root:7,
   also:'Tiles in France, the soldier\u2019s bed again in England',
   text:'The oldest jewellery anyone has found is 33 sea-snail shells from Bizmoune Cave in Morocco, at least 142,000 years old. The holes are polished with wear. Long before anyone planted a field or fired a pot, people were getting dressed up for each other.',
   path:BED, z:[.35,.2,.55,.3,.75,.2,.95,.3],
   grab:[{s:[0,2],d:[-1,0]},{s:[4,6],d:[1,0]}],
   land:{ hands:[C('sabazios','f',.13,.13,.62,22,1,'l'),C('terra','m',.885,.16,.42,-20,0,'r'),C('steel','t',.36,.9,.66,-150,0,'b'),C('marble','a',.665,.9,.5,-120,0,'b')],
     disp:[{t:'DIAMONDS',ax:'x',x:[.205,.738],seed:[[.1,.17],[.9,.19]]}], story:{x:.15,y0:.5,y1:.97,al:'l',max:360,fs:[24,16.5],va:.6} },
   port:{ hands:[C('sabazios','f',.1,.08,.5,26,1,'l'),C('terra','m',.93,.1,.3,-20,0,'r'),C('steel','t',.3,.5,.46,0,0,'l',{to:-40}),C('marble','a',.72,.5,.38,0,0,'r',{to:-140})],
     disp:[{t:'DIAMONDS',ax:'x',x:[.21,.69],seed:[[.1,.105],[.9,.115]]}], story:{x:.5,y0:.68,y1:.985,al:'l',max:350,fs:[21,15.5]} } },

 { id:'cats-eye', name:'Cat\u2019s Eye', dye:DYE.moss, root:0,
   also:'Cow\u2019s eyeball in Korea, horse\u2019s eye in Japan',
   text:'On Cyprus, 9,500 years ago, somebody was buried with a cat. It lies forty centimetres away, facing the same direction. There were no wild cats on the island. Someone had brought them there, over open sea, in a small boat.',
   path:[L(2),P(q=>q.mid(0,1,.12,1),.95),L(3),P(q=>q.mid(2,3,.1,-1),.2),B(2,1),B(0,1),P(q=>q.mid(0,1,.1,1),.2),L(1),P(q=>q.mid(2,3,.12,-1),.95),L(0),P(q=>q.mid(0,1,.08,1),.3),B(1,1),B(3,1),P(q=>q.mid(2,3,.08,-1),.3)],
   grab:[{v:[1,6,10],d:[0,-1]},{v:[8,3,13],d:[0,1]}],
   land:{ hands:[C('flower','f',.085,.13,.62,-52,0,'t'),C('apollo','a',.765,.12,.74,-34,0,'t'),C('nara','b',.1,.9,.86,14,0,'b'),C('silver','f',.77,.89,.86,6,0,'b')],
     disp:[{t:'CAT\u2019S',ax:'x',x:[.112,.25],seed:[[.08,.52],[.24,.52]]},{t:'EYE',ax:'x',x:[.33,.532],seed:[[.24,.52],[.6,.52]]}], story:{x:.895,y0:.2,y1:.95,al:'l',max:260,fs:[24,16],va:.42} },
   port:{ hands:[C('flower','f',.06,.07,.42,-52,0,'t'),C('apollo','a',.94,.07,.6,-34,0,'t'),C('nara','b',.06,.57,.6,16,0,'l'),C('silver','f',.93,.57,.6,-8,0,'r')],
     disp:[{t:'CAT\u2019S',ax:'x',x:[.095,.295],seed:[[.1,.32],[.32,.32]]},{t:'O',ax:'x',x:[.37,.63],seed:[[.35,.32],[.65,.32]]},{t:'EYE',ax:'x',x:[.705,.905],seed:[[.68,.32],[.9,.32]]}], story:{x:.5,y0:.66,y1:.985,al:'l',max:250,fs:[20,15]} } },

 { id:'fish-in-a-dish', name:'Fish in a Dish', dye:DYE.woad, root:-5,
   also:'Rice-mill pestle in Korea, a hand drum in Japan',
   text:'By a lake in the Jordan valley, 780,000 years ago, someone cooked fish. Some of the carp there grew two metres long. Our own species did not exist yet. All the same, nobody cooks a fish that size to eat alone.',
   path:[L(0),P([.0,-1],.6),P([1,-1],.6),L(1),P([0,0],.95),L(3),P([1,1],.4),P([0,1],.4),L(2),P([1,0],.95)], mid:1,
   grab:[{s:[1],d:[0,-1]},{s:[6],d:[0,1]}],
   land:{ pl:[.165,.465],pr:[.835,.465], hands:[C('quartz','f',.18,.115,.62,0,1,'t',{to:78}),C('steel','m',.83,.09,.62,0,1,'r',{to:150}),C('borneo','t',.16,.9,.74,-24,1,'l'),C('athena','m',.86,.9,.9,14,0,'r')],
     disp:[{t:'FISH IN A',ax:'x',x:[.31,.69],seed:[[.2,.45],[.8,.45]]},{t:'DISH',ax:'x',x:[.31,.69],seed:[[.2,.48],[.8,.48]]}], story:{x:.5,y0:.72,y1:.985,al:'c',max:720,fs:[28,16],bot:1} },
   port:{ pl:[.1,.315],pr:[.9,.315], hands:[C('quartz','f',.16,.07,.5,0,1,'t',{to:78}),C('steel','m',.84,.06,.5,0,1,'r',{to:150}),C('borneo','t',.13,.59,.6,-24,1,'l'),C('athena','m',.88,.59,.7,14,0,'r')],
     disp:[{t:'FISH IN',ax:'x',x:[.29,.71],seed:[[.2,.3],[.8,.3]]},{t:'A DISH',ax:'x',x:[.29,.71],seed:[[.2,.33],[.8,.33]]}], story:{x:.5,y0:.66,y1:.985,al:'l',max:350,fs:[21,15.5]} } },

 { id:'clock', name:'Clock', dye:DYE.logwood, root:-7,
   also:'The last figure, held upright like a tall clock',
   text:'In a cave on Mount Carmel, around 12,000 years ago, people lined graves with flowering sage and mint, then laid their dead on top. The stems pressed their shapes into the mud. That is how we know there were flowers, and that it was probably spring.',
   path:[L(0),P([1,'t'],.6),P([1,'b'],.6),L(2),L(3),P([0,'b'],.8),P([0,'t'],.8),L(1)], z:[.8,.6,.4,.3,.8,.8,.5,.3], clock:1,
   grab:[{s:[5],d:[-1,0]},{s:[1],d:[1,0]}],
   land:{ cx:[.225,.445],ct:.14,cb:.735, hands:[C('marble','b',.255,.05,.62,52,0,'t'),{ref:0,p:'a'},C('nara','a',.262,.925,.98,2,0,'b'),{ref:2,p:'c'}],
     disp:[{t:'CLOCK',ax:'y',y:[.175,.655],seed:[[.335,.2],[.335,.7]]}], story:{x:.7,y0:.16,y1:.9,al:'l',max:560,fs:[32,18],va:.5} },
   port:{ cx:[.09,.43],ct:.11,cb:.6, hands:[C('marble','b',.22,.03,.52,52,0,'t'),{ref:0,p:'a'},C('nara','a',.145,.7,.66,2,0,'b'),{ref:2,p:'c'}],
     disp:[{t:'C',ax:'y',y:[0.135,0.217],seed:[[.25,0.135],[.25,0.217]]},{t:'L',ax:'y',y:[0.225,0.307],seed:[[.25,0.225],[.25,0.307]]},{t:'O',ax:'y',y:[0.315,0.397],seed:[[.25,0.315],[.25,0.397]]},{t:'C',ax:'y',y:[0.405,0.487],seed:[[.25,0.405],[.25,0.487]]},{t:'K',ax:'y',y:[0.495,0.577],seed:[[.25,0.495],[.25,0.577]]}], story:{x:.74,y0:.13,y1:.96,al:'l',max:196,fs:[21,15.5],va:.35} } },

 { id:'your-turn', name:'Your turn', dye:DYE.madder2, root:0, ring:3,
   also:'The string keeps every dye it has passed through',
   text:'None of this works with one pair of hands. Knot two metres of string into a loop, then go and find someone.',
   path:[], grab:[{s:[0],d:[0,-1]},{s:[5],d:[0,1]}],
   land:{ c:[.5,.46],r:[.405,.39], hands:['smile.l','smile.r','borneo.f','quartz.f','silver.f','iron.m','dogon.r','gilt.f','apollo.a','athena.m','sabazios.f'], size:.5, big:.6,
     disp:[{t:'YOUR TURN',ax:'x',x:[.3,.688],seed:[[.25,.42],[.75,.42]],bot:.49}], story:{x:.5,y0:.52,y1:.76,al:'c',max:430,fs:[24,16]} },
   port:{ c:[.5,.43],r:[.40,.34], hands:['smile.l','smile.r','borneo.f','quartz.f','silver.f','iron.m','dogon.r','gilt.f','apollo.a','athena.m','sabazios.f'], size:.4, big:.42,
     disp:[{t:'YOUR',ax:'x',x:[.365,.655],seed:[[.3,.31],[.7,.31]],bot:.347},{t:'TURN',ax:'x',x:[.325,.68],seed:[[.3,.4],[.7,.4]],top:.36,bot:.457}], story:{x:.5,y0:.468,y1:.68,al:'c',max:230,fs:[20,14.5]} } }
];

const SOURCES = [
 ['The figures and their names','Caroline Furness Jayne, String Figures (1906), pages xii to xv and 324 to 336','https://archive.org/details/stringfiguresstu00jayn'],
 ['Footprints at White Sands','US National Park Service, 2020','https://www.nps.gov/whsa/learn/news/nr100920.htm'],
 ['The man at Man Bac','Tilley and Oxenham, International Journal of Paleopathology, 2011','https://doi.org/10.1016/j.ijpp.2011.02.003'],
 ['Children\u2019s finger marks at Rouffignac','University of Cambridge, 2011','https://www.cam.ac.uk/research/news/prehistoric-pre-school'],
 ['Prehistoric baby bottles','Dunne and others, University of Bristol, 2019','https://www.bristol.ac.uk/news/2019/september/prehistoric-baby-bottles.html'],
 ['Shell beads at Bizmoune','Sehasseh and others, Science Advances, 2021','https://pmc.ncbi.nlm.nih.gov/articles/PMC8457661'],
 ['The cat on Cyprus','Vigne and others, Science, 2004, reported by National Geographic','https://www.nationalgeographic.com/animals/article/oldest-known-pet-cat-9500-year-old-burial-found-on-cyprus'],
 ['Cooked fish at Gesher Benot Ya\u2019aqov','Tel Aviv University, 2022','https://english.tau.ac.il/node/3247'],
 ['Flowers at Raqefet Cave','Nadel and others, PNAS, 2013','https://pmc.ncbi.nlm.nih.gov/articles/PMC3718103']
];
