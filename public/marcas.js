'use strict';
// O site não informa a marca de cada anúncio: ela é achada pelo nome do produto.
// Lista de comprasparaguai.com.br/marcas/ sem as que são palavras comuns (Red, Classic, Polo...), mais as que faltavam.
// shortcut: lista fixa, marca nova não entra sozinha; acrescente aqui.
const MARCAS = `1More|3COM|3DR|3nStar|4711|4life|4on|5.11 Tactical|7Camicie|A'Gold|Aalto|Abercrombie & Fitch|Abib|Abko|Abrasado|Absolut|Abu Garcia|Abxylute|Abyat|
AC/DC|Accubanker|Acefast|Acemagic|Acer|Acoustic Research|Acqua Di Parma|Acquadì|Ada Tina|Adak|Adata|Adidas|Adjust|Adyan|Afnan|Afox|Afterglow|
AfterShokz|Agatha|Agatha Ruiz De La Prada|AgfaPhoto|Agl|AGM|AGV|Aigo|Aikon|Aiper|Aiptek|Air Live|Airoh|Aiwa|Ajazz|Ajmal|Ajunbee|Ajyad|Akaso|AKG|
Al Absar|Al Ambra|Al Fares|Al Gazal|Al Haramain|Al Malakia|Al Qusay|Al Wataniah|Al-A'Raaf|Alamo|Alamos|Albane|Alcatel|ALD|Alejandro Sanz|Alesis|
Alexandre.J|Alfa Romeo|Alfaparf|Alhambra|Alienware|AllWays|Alma Negra|Almas|Alpha Theta|Alphaplay|Alphasat|Alphasonik|Alpine|Altec|
Alviero Martini|Amaran|Amarula|Amazon|Ambrosoli|AMD|Amenews|Amercook|America Box|Amouage|Ampeg|Ana Hickmann|Anbernic|Andeluna|Andis|Anfar|
Angelica Zapata|Animale|Anker|Anne Klein|Another Sexy|Anthbot|Antonio Banderas|Antonio Puig|Anua|Anycubic|Anyvape|AOC|Aochuan|APC|Aperol|Apple|Appolo|
APS|Aputure|Arabiyat|Aramios|Arcor|Arctic|Ard Al Zaafaran|Aresti|Argom|Argox|Ariana Grande|Ariaz|Aris|Arktek|Arlyn|Armaf|Armand Basi|Armani Exchange|
Arnaud|Arnette|Arqus|Arrogance|Artcom|Aryan|Asdaaf|Asics|Aspire|Asrock|Assaf|Assala Prime|Asten|Asus|Asustor|Athomics|Atouch|Attack Shark|Atto|ATV|
Audeze|Audio-Technica|Audisat|Aula|Auraa Desire|Aurora Scents|Aussie|Australian Gold|Autel Robotics|Avanti|Avar Collection|Avec Creations|Axis|Axxis|
Ayelet|Az-America|Azbox|Azha|Azza|Azzaro|B-Bomber|Babolat|Babycakes|BaBylissPRO|Bacardi|Baileys|BAK|Balbás|Baldessarini|Ballantine's|BalMy|Baly|
Balzano|Bambu Lab|Banana Boat|Banana Republic|Baofeng|Barbasol|Bardinet|Barefoot|Barkleys|Baseus|Basso|Bauducco|Bayanegra|Bazooka|Be Quiet!|Beats|
Beats By Dre|Beautik|Bed Head|Bee Electrics|Beefeater|Beelink|Behringer|Belgian|Belkin|Beluga|Belvedere|Bematech|Benediktiner|Benetton|Benmax|BenQ|
Benro|Bentley|Berbau|Berlinger|Bertoni|Bespoke|BetaFPV|Betty Cora|Beurer|Beverly Hills Polo Club|Beyonce|Bharara|Bi-Es|Bid|Bidaya|Bigelow|Bigme|
Billie Eilish|Binggrae|Bio Balance|Bioderma|Biostar|Birra Moretti|Bitmain|BKR|Black & Decker|Black Shark|BlackBox|Blackmagic|Blackview|Blauer|
Blaupunkt|Blenders|BLG|Blu|Bluboo|Bluetti|Bluhan|Blulory|Blumarine|BLVK|Bmax|BMW|Boadicea|Boé|Bollini|Bols|Bombay|Boombastic|Borges|Born in France|
Born to Vape|Borntostandout|Bosch|Bose|Bosgame|Bottega|Boucheron|Boulevard|Boya|Braccialini|Bramare|Brand Collection|Brasilberg|Braun|Britania|
Britney Spears|Brooks|Brother|Bruichladdich|Brut|BSN|BTV|Bubba|Buchanan’s|Budweiser|Bugs Bar|Bulldog|Bulleit Bourbon|Bullpadel|Bulova|Burberry|
Burnett's|Bushnell|Bvlgari|Byredo|Byrobot|C Idea|C4 Energy|Cabrales|Cachamai|Cacharel|Cadbury|Cafe Café|Caffo|Caloi|Calvet|Calvin Klein|
CamelBak|Campari|Cannagin|Cannamela|Canon|Capitan Cuac|Captain Morgan|Carbonell|Cardo|Carey|Carioca|Carlevana|Carmen|Carmencita|Carolina Herrera|
Carrera|Carrier|Carter's|Cartier|Carven|Casa Donoso|Case Logic|Casillero Del Diablo|Casio|Castel Mimi|Caterpillar|Catto's|Cavendish & Harvey|CCE|CCIT|
Cecchi|Celestron|Celimax|Cellini|Century|Cetaphil|Champion|Chandon|Chanel|Chenson|Chicco|Chilly Beats|Chivas Regal|Chloé|Choice Selection|Cholula|
Chopard|Chris Adams|Christian Siriano|Christina Aguilera|Christine Darvin|Chupa Chups|Chuwi|Ciga Design|Cinebox|Cisco|Citadelle|Citizen|Clan MacGregor|
Clarion|Climax|Clinians|Clinique|Coach|Cobos|Coby|Coca-Cola|Cofinluxe|Cogo|Coilart|Cointreau|Colavita|Cole Haan|Coleman|Color Box|Colorful|Colour Me|
Columbia|Compaq|Conair|Concha y Toro|Conde de Serpa|Conforterm|Conlux|Consumer|Contigo|Continental|Converse|Cool & Cool|Cooler Master|Coppenrath|
Corona|Corsair|Costa d'Oro|Cougar|Cragganmore|Crayola|Crazon|Creality|Creed|Cricova|Cristiano Ronaldo|Crocs|Crucial|Crystal Head|Cuba|Cubot|Cudy|
Cuisinart|Cusenier|Cutty Sark|Cyrus|D-Cell|D-Link|d-TV|D.V. Catena|Daddario|Dahua|Daiwa|Dallmayr|Dammann Frères|Daniel Klein|Daniel Wellington|Danisa|
Dante|Danzka|Dar El Ward|Dark Dog|DarkFlash|David Beckham|David Jones|Davidoff|DC Shoes|Ddpai|De Cecco|De Chelles|De Kuyper|Definitive Tech|Delgacil|
Delice Solaire|Delirium|Dell|DeLonghi|Demgel|Denon|Devia|Devsana|Dewalt|Diadora|Diesel|Dignite|Dinner Lady|Dior|Discovery|Disney|DJI|Dlux|Doberman|
Docile|Dolce & Gabbana|Dom Perignon|Don Julio|Doña Paula|Donna Karan|Doogee|Dorall Collection|Dori|Dotcom|Dotmod|Dove|Dr House|Dr. Althea|Drambuie|
Dreame|DreamGEAR|Dronic|Drop Shot|Dsquared2|Dubliner|Duel|Dulce Manjar|Dumont|Dunhill|Dunlop|Duosat|Duracell|Dymatize|Dynabook|Dyson|E-Reise|Eai TV|
Earth's Creation|Ebuzz|Ecko|Eco Mania|EcoFlow|EcoGreen|Ecopower|Ecoramic|Ecovacs|Ecoxtreme|Edeka|Edelmeister|Edifier|Eduardo Vidal|Efest|Egoista|
Egy Orient|Eisenbahn|El Avion|El Enemigo|El Padrino|El Principal|Elago|Eleaf|ElectroBras|Electrolux|ElectroPro|Elegoo|Elfbar|Elfworld|Elg|Elgato|Elgin|
Elie Saab|Elizabeth Arden|Elizabeth Taylor|Elodie Roy|Elysees Fashion|Elysio|Emanuel Ungaro|Emeet|Emiliana|Emper|Emporio Armani|Emtop|Encore|EnGenius|
Enrico Coveri|ENV|Enzo|Epiphone|Epson|Equissolis|Erdinger|Errazuriz|Escada|Espirit de Versailles|Espiritu de Chile|Essager|Esse Strikes The Notes|
Estée Lauder|Estelle Ewen|Estrella Galicia|ETV Box|Eucerin|Evaflor|Evan Williams|Everlast|Evoluderm|Evoo|Ewtto|Ex Nihilo|Excellent|Ezflow|Ezviz|FA|
Faber Castell|Façonnable|Familia Blanco|Fanvil|Fariis|Farjini|Fat Panda|Feelworld|Fender|Fenix|Ferrari|Ferrero|Festina|FGT|Fiat 500|FiberHome|Fifine|
Fifty Pounds|Fila|Filippo Berio|Finca El Origen|Fini|Fireball|Fisher Price|Fitbit|Fixman|Flashforge|Flavia|Flensburger|Flor de Caña|Flying Goose|
Flytec|Focal|Folie Pure|Foneng|Fontaine|Food Club|Formfit|Fossibot|Fossil|Foston|FQ777|Fragluxe|Fragonard|Fragrance World|Frahm|Frais Et Frais|
Franck Olivier|Frangelico|Frank's|Franziskaner|Fred Hayman's|Free Home|Freei|Freelook|Freeman|Freemax|Freesky|Freixenet|French Avenue|French's|
Frosty|FTX|Fuego Valyrio|Fujifilm|Fume|Funko|Furla|G-Tide|G.Skill|GA.MA|Gabriela Sabatini|Gainward|Gairriy|Galanz|Galax|Galaxy Concept|Galaxy Plus|
Gamdias|Game Box|Gamemax|GameSir|Gap|Garmin|Garnier|Gateway|GE|Geek Bar|Geekom|Geekvape|Gem Cube|Gemini|Gemma Di Luna|General Tire|Genius|
Georges Mezotti|Germaine de Capuccini|Geske|Getorli|Ghis|Gian Marco Venturi|Gianfranco Ferre|Gibson's|Gigabox|Gigabyte|Gilbey's|Gilles Cantuel|
Gillette|Giorgio Armani|Giorgio Beverly Hills|Gisada|Givenchy|Glen Moray|Glenfiddich|Glenkinchie|Glenmorangie|Globalsat|Glorious|Gluconex|GMKtec|GNC|
Go Link|Go Net|Goal Pro|Gobox|Godin|Godiva|Godox|Gold Bar|Gold TV|Goldkenn|GoLine|Good Energy|Goodweather|Google|Goorin Bros|GoPro|
Gorbatschow|Gordon's|Gosat|Grace Of London|Gran Enemigo|Grand Marula|Grandeur|Grandstream|Grant's|Grasovka|Gree|Greenall's|Grés|Gretsch|Grey Goose|
Griffin|Gritti|Gucci|Guerlain|Guess|Gulf Orchid|Gullón|Gunnar|Guy Laroche|Guylian|H&M|Haagen-Dazs|Haier|Hamidi|Hamilton Beach|Hanin|Haribo|
Harman/Kardon|Hartke|Hasa|Havana Club|Havanna|Havit|Hawaiian Tropic|Hayman's|HC Premium|HD Play|Head|Heiko|Heineken|Heinz|Hendrick's|Henkell|Herdez|
Hering|Hermes|Hetzer|HighTV|Hikvision|HiLook|Hinor|Hiram Walker|Hisense|Hitachi|HJC|Hoco|Hohem|Hoka|Hollister|Hollyland|Honeywell|Honor|Hopestar|Hori|
Horseball|Hoss|Hotwav|HP|HQD|Hrebos|HTC|HTV|Huawei|Hubble Connected|Hugo Boss|Huion|Hunting Lodge|Hydrant|Hydrapeak|Hydro Flask|HYE|HyperLink|Hypnos|
Hyppe|Hyte|Hyundai|Ibanez|iBest|Ibraheem Al.Qurashi|Icandy|Ice Breakers|Iceberg|iCOM|Igloo|iLuv|Imou|Imperium|Indomita|Infinity Bar|Infinix|Infocus|
Infosec|Ingco|Initio|Inove|Insignia|Insta360|Instituto Español|Intel|Intelbras|Interbras|Intesa|Invens|Invicta|Iomega|Ipbox|iPrimeTV|Ipro|iScents|
iSound|Issey Miyake|Isurevape|Itatiaia|Itel|ITV|Iuron|iView|J & B|Jabra|Jack Daniel's|Jack Hope|Jackson|Jacomo|Jacques Bogart|Jadever|Jagermeister|
Jaguar|Jameson|Jamo|JBK|JBL|Jean Paul Gaultier|Jean Rish|Jeanne Arthes|Jeanne En Provence|Jeep|Jennifer Lopez|Jesus Del Pozo|Jim Beam|Jimmy Choo|JIO|
Jo Malone London|Jo Milano|John Frieda|John Lee|John Varvatos|Johnnie Walker|Joico|Jolca|Joli Joli|Joma|Jonsbo|Joog|Joop!|Jordana|Jose Cuervo|
Juan Valdez|Juicy Couture|Juliette Has A Gun|Jupiter|Jura|Just Cavalli|Just Jack|Just Juice|Juucy|JVC|Kaiserdom|Kalimat|Kamrui|Kangertech|KAO|
Karen Low|Karl Lagerfeld|Karseell|Kate Spade|Katy Perry|Keen|Keepdata|KEF|Kelme|Kemei|Kenko|Kenneth Cole|Kenwood|Kenzo|Kerastase|Kerasys|
Ketel One|Keune|Keyroad|Khadlaj|Kicker|Kidsmania|Kidy|Kilian|Kingjoy|Kingseven|KingSpec|Kingston|Kipling|Kirkland|Kisonli|Kitchenaid|Kittop|Klevv|Klin|
Klip Xtreme|Klipsch|Kobo|Kodak|Kolav|Kolke|Konfulon|Konus|Korg|Korkmaz|Kostriber|Krip|Kruger|Ksara|KTV|Kühne|Kvint|KwikPen|Kylie Jenner|Kylie Minogue|
KZ|L'Affair|L.A. Girl|La Espanola|La Marsellesa|La Perla|La Rive|La Roche-Posay|La Sevillana|Label 5|Lacie|Lacoste|Lacta|Ladyliss|Lafayette|Lalique|
Lamborghini|Lancôme|LanderFit|Lanvin|Laowa|Larios|Las Perdices|Lattafa|Laverne|Lay's|Le Bonheur|Le Falconé|Leatherman|Lee Stafford|Lefties|Lennox|
Lenovo|Lexar|Lexical|Lexmark|Lexuznet|LG|Lian Li|Licor 43|Life Pod|Lilyeve|Lindt|Linksys|Linkworld|Linn Young|Lipoland|Lipoless|Liqua|Lizze|Loewe|
Logitech|Lolita Lempicka|Lomani|Longchamp|Lonkoom|Loreal|Lorenzo de Agrelo|Los Boldos|Los Nietitos|Los Vascos|Lost Angel|Lost Vape|Lotte|Lotto|
Louis Varel|Louis Vuitton|Lovali|Love Collection|LPDO|LS2|LucidSound|Lucky Brand|Luffbar|Luigi Bosca|Luis Felipe Edwards|Lulu Castagnette|LUO|Luxardo|
Luxerom|Luxor|Luxshav|Lydsto|M.A.C|Mabe|MAC Cosmetics|MacArthur's|Macrovip|Macroway|Mad Hatter|Madman|Madonna|Magefesa|Magna|Magnavox|Mahou|
Maison Alhambra|Maison Asrar|Maison Awad|Maison de Milan|Maison Micallef|Malizia|MAM|Mancera|Mandarina Duck|Mangoo|Manhattan|Mannatech|Mapex|Marantz|
Marc Jacobs|Marc Joseph|Marie Brizard|Marina De Bourbon|Markvision|Marqués de Riscal|Marshall|Marson|Marsriva|Martin Sesse|Maruri|Marvel|Marvo|
Marxzelle|Maryaj|Máscara de Fuego|Maserati|Maskking|Massaluca|Maston|Matin Martin|Mauboussin|Mawwal|Max Fly|Maxbar|Maxell|Maxon|MaxRacer|Maybelline|
Mayos|Mazzei|MB Parfums|MC Cartney|McCormick|Mcdodo|Medicube|Mega Star|Megabass|MegaBox|Megir|Meike|Mekka|Memo|Memwa|Mentos|Meoflix|Mercedes-Benz|
Mercusys|Merkury|Merrell|Meta|MG Spirit|Mibo|Mibro|Michael Kors|Microfins|Micron|Microsoft|Microwear|Midas|Midea|MikroTik|Milani|Milestone|Milka|
Miller|Mimar|Ming Chu|Miracurl|Mirada|Miss Rôse|Missha|Missoni|Mister Potato|Mitsubishi|Mitsuca|Mitsuo|Mizuno|Modyafa|Mojo|Molimix|Molyneux|
Moncler|Mondial|Monkey Shoulder|Monster|Monster Energy|Montale|Montblanc|Montecampo|Montes|Montwood|Moondrop|More Fitness|Moretti|Morgan|Mormaii|
Moschino|Moti|Motorola|Moulinex|Mount Gay|Mox|Moxom|MR. Freeze|MR. Yoop|MSI|MT Helmets|Mtek|MTX|Muela|Multigraph|Multilaser|Multisat|Munich|MuscleTech|
Mushkin|Mykonos|Nabeel|Nacon|Nadia Ferreira|Nakamichi|Naked|Nanine|Nanlite|Napoli|Nappo|Narciso Rodriguez|Narken|Nask|Nasma|Nasty Juice|Natrol|
Natural Honey|Nature's Truth|Nautica|Navarro Correas|Navee|NAY|Nazabox|Nazareno Gabrielli|NComputing|NEC|Neeche|Nerds|Nescafé|Nestle|Net Line|
Neugebauer|Neutrik|Neutrogena|Nevoks|New Balance|New Brand|New Color|New Era|Nexa|Nicasia|Nice Paris|Niche Avenue|Nicolas Feuillatte|Nikbar|Nike|Nikon|
Nina Ricci|Ninebot|Ninja|Nintendo|Nishane|Nitecore|Niu|Nivea|Nokia|Nomu|Nongshim|NovaStar|Nox|Nubia|Numark|Numbuzin|Nuspa|Nusuk|Nutrata|Nutrex|Nuu|
Nuvo|Nvidia|Nylaa|Nyx|O'Mara's|Oakley|Obsbot|Oculus|Oettinger|Off White|OKF|Olaplex|Old Parr|Old Star|Ole Smoky|Olitalia|Olmas|Olympikus|Olympus|
Omerta|Omron|On Running|On Tv|OnBongo|Onduo|One Direction|Oneodio|Onida|Onikuma|Onkyo|Onled|Onlyou|Onsound|Onyx Boox|Openbox|Oppo|
Optimum Nutrition|Optoma|Oraimo|Oreo|Orient|Orientica|Oscar De La Renta|Ossion|Oster|Ottocast|Ottoni|Oukitel|Oura|Oxbar|Oxdog|Oxva|Pacha Ibiza|Pachuca|
Paco Rabanne|Palazzo|Palit|Palmer's|Paloma Picasso|PAM|Panamax|Panasonic|Panchitos|Pantene|Pantum|Pardus|Parfums de Marly|Paris Bleu|Paris Corner|
Paris Hilton|Paris Royale|Parkers|Parlux|Parrot|Pascal Morabito|Patagonia|Patriot|Patrón|Paul Frank|Paul Vess|Paulaner|Peavey|Pechery|Pedro Del Hierro|
Pelco|Pelonis|Pendora Scents|Pentax|Pepe Jeans|Peroni|Perrier Jouët|Perry Ellis|Persol|Petit Bateau|Philco|Philips|Pierre Bernard|Pierre Cardin|
Pierre Lannier|Pineng|Pink Sugar|Pino Silvestre|Pintamax|Pioneer|Piping Rock|Pirelli|Pix Bar|Plaud|Play Game|PNT|PNY|Poedagar|Polaroid|Poliakov|Police|
Polycom|Ponche Kuba|Pop TV|Porsche Design|Porto Cruz|Positivo|Positron|Posonic|Potato King|PowerA|PowerColor|Powerpack|PowerTrac|Powkiddy|Prada|Pravda|
Precoce|Prestigious Parfums|Prima Chic|Primigi|Pringles|Pro Mountain|Pro-Move|Probox|Proctor Silex|Pronol|Prosper|Protos|Puccini|Puerto de Indias|
Pulenta|Pull&Bear|Pulsar|Puma|Punta Ballena|Pyne Pod|Pyramid|Q-See|QCY|Qnap|QSC|QSHY|Quanta|Quiksilver|Quorum|Qylar|QZSD|Ralph Lauren|Ramirez|
Ranchitos|RandM|Rapala|Rapoo|Raquis|Rasasi|Rave Bar|Ray-Ban|Rayhaan|Raymond Huet|Rayovac|Razer|RCA|Real Madrid|Real Time|Realme|Realtek|Rebul|Red Bull|
Redline|Redragon|Reebok|Reef|Régalien|reMarkable|Renato Balestra|Replay|Revlon|Rexona|Reyane Tradition|Richmond|Ricoh|Ridata|Rihanna|Riiffs|RingConn|
RioBar|Risala|River Sports|Rívolí|Roadstar|Robert Mondavi|Roberto Capucci|Roberto Cavalli|Roborock|Roccobarocco|Rochas|Rock's|Rockbag|Rockford Fosgate|
Rodicar|Roja|Rossi D'Asiago|Royal Kludge|Royal Opera|Royal Salute|Rue Pergolese|Ruffino|Rugone|Rusty|Rutini|S.T.Dupont|Sabrina Carpenter|
Saint Felicien|Saint Hilaire|Saint-Gottard|Sally Hansen|Salomon|Salvador Dali|Salvatore Ferragamo|Samsung|Samyang|San Pedro|Sanci|Sandisk|Santa Alicia|
Santa Carolina|Santa Helena|Santa Julia|Santa Rita|Santisima Trinidad|Sanyo|Sapphire|Sarah Jessica Parker|Satechi|Satellite|Saucony|Scentology|Sceptre|
Schwartzhog|Schwarzkopf|Scorpion|Scottish Leader|Scuf|Seagate|Sebastian|Secrets London|Seetec|Seetronic|Seiko|Selky|Semaglix|Sennheiser|Senscience|
Sergio Tacchini|Serpis|Sex Addict|Sexy Hair|Shakira|Shamsonic|Shark|Sharp|Sheridan's|Shimano|Shirley May Deluxe|Shiseido|Shoei|Shokz|Show TV|Showbox|
Shure|Siberian|Sieco|Siera|Sierra|Sigma|Silicon Mix|Silverstone|Simmons|Sir Edward's|Sirui|Sistelle Paris|Siux|Sixer|SJCAM|SJGAM|SK Hynix|Skagen|
Skechers|SKIN1004|Skip Hop|Skittles|Skmei|SKP Pro Audio|Skybox|SKYY|Slapple|Slimex|Smart Collection|Smart Vision|Smart Wheel|Smartfy|Smiling Shark|
Smirnoff|Smok|Smucker's|Snapmaker|Snowwolf|Soalheiro|Sobieski|Solace|Sonaki|Sonicview|Sonifer|Sonoff|Sony|Sorgin|Sorvella|Sospiro|SounDigital|
Soundpeats|Soyo|Spalding|Spigen|Spirit Of Kings|SportBox|St. Dalfour|St. Ives|Stabilo|Staedtler|Stanley|Star Hoverboard|Stark|Starlink|State Of Mind|
Steelseries|Stella Artois|Stella Dustin|Stetsom|Stolichnaya|Stradivarius|Strega|STV|Style & Scents|Suavinex|Suggar|Sumax|Sundance|Sundown|Sunmi|Suorin|
Super Hair Dryer|SuperBox|SuperSonic|SuperTV|Suunto|Suzuki|Swarovski|Swatch|Swiss Arabian|Swiss Dream|Swiss Gear|Syma|Synology|T-Dagger|
T.G.|Tabasco|Tagima|Taiff|Tailg|Taittinger|Takamine|Takeya|Talisker|Tamron|Tanqueray|Taramps|Tarapaca|Targus|Tasco|Tatakua|Tayas|
Taylor Swift|TCB|TCL|Teac|Team Group|Tecno|Ted Lapidus|Tek|Tentazione|Tequilero Del Leste|Teresa Del Castillo|Teros|Terrano|Terranoble|Tesla|Teslacigs|
Thameen|The Black Sheep|The Botanist|The Dalmore|The Famous Grouse|The Macallan|The Merchant Of Venice|The Vitamin Shoppe|The Voice|Thermalright|
Thermaltake|Thierry Mugler|Thoq Al Hawamer|Thronmax|Thrustmaster|Thule|Thypoch|Tia Helena|Tiburon|Tic Tac|Tiffany & Co.|Tigre|TigreCook|Tilibra|Tilta|
Timberland|Timex|Tineco|Tirzec|Tirzedral|Tiscaz|Tissot|Tiziana Terenzi|Tiziano Bonini|TKS|Toblerone|Tocomlink|Tocomsat|Tokina|Tolón-Tolón|Tom Ford|
Tomatin|Tommy Hilfiger|TomTom|Tonino Lamborghini|Top Fishing|Top TV|Tora Bika|Tornado|Tory Burch|Toshiba|TotoLink|Tough Master|Tourobox|Tourosat|Tous|
Tovaritch|TP-Link|TPK|Tramontina|Trapiche|Traversa|Tree Hut|Tres Plumas|Treseme|Trim|Trimui|Tronsmart|Truly|Truper|Truss|Trussardi|Tryx|Tsubaki|Tucano|
Tunas|Tuning|Turtle Beach|Tutto Calabria|TV Box|TVAmérica|Twinings|Tycon|U.S. Polo Assn|Ubiquiti|UCC Life|Udirc|Ulanzi|uleFone|Ulric De Varens|
Ultra Cool|Ultrabox|Umbro|Umidigi|Under Armour|Undurraga|Unic|Uniden|UniTV|Unnion|UP Gamer|UTV|Uwell|Valdivieso|Valentino|Valor|Valve|
Van Camp's|Van Cleef & Arpels|Vans|Vapeman|Vapengin|VapeSoul|Vapetasia|Vaporesso|Vaseline|Vcan|Velds|Vemmax|Ventisquero|Verbatim|Versace|Vertex|Vertiv|
Veuve Clicquot|Vezr|Vgod|Via Paris|Vichy|Victoria's Secret|Victorinox|Victorio & Lucchino|Vidvie|Viewsonic|Vigilante|Viktor & Rolf|Villa Cardea|
Villa Massa|Viltrox|Vina Maipo|Vinovalie|Visard|Visionbras|VisionSat|Vital Care|Vivitar|VivoStar|Vizio|Vizzion|Vogue|Volaré|Voopoo|Voyager|
Vozol|Vsat|VT Cosmetics|VTV|Vûrv|Wacom|Wadfow|Wahl|Waka|Wange|Wanli|Warwick|Washburn|Waterpik|Wavytalk|Wearfit Pro|Weedoo|Weifeng|Weinrich|Wella|
Western Digital|Westinghouse|White Horse|Whitley Neill|Whyte & Mackay|Wild Turkey|William Peel|Wilson|Winca|Winning Star|Wismec|Wiwu|WLmouse|WLtoys|
Wmark|Women Secret|Woodford|Wrigley's|Wubian|Wyborowa|Wybot|X-Tech|Xerjoff|Xerox|XFX|Xiaomi|Xion|XO|XP-Pen|XPG|Xplus|Xtech|Xtreme|Xtrike Me|Xuxu|Yaber|
Yadea|Yaesu|Yamaha|Yapafa|Yealink|Yo-Zuri|Yonex|Yongnuo|Yookie|Yoop|Yoxy|Yunmai|Yuoto|Yves De Sistelle|Yves Saint Laurent|Zaap TV|Zakat|Zaros|Zegna|
Zernoff|Zeven|Zhiyun|Zildjian|Zimaya|Zippo|ZipSmart|Zirconia Prive|ZKTeco|Zojirushi|Zomo|Zonin|Zotac|ZTE|Zubrowka|Zuccardi`;
// Outros jeitos de escrever: palavras do nome, sem acento e sem pontuação -> marca.
const APELIDOS = {
  "carter s": "Carter's", "pullandbear": "Pull&Bear", "pull and bear": "Pull&Bear", "us polo": "U.S. Polo Assn", "u s polo": "U.S. Polo Assn",
  "polo ralph lauren": "Ralph Lauren", "boss": "Hugo Boss", "k cole": "Kenneth Cole", "ck": "Calvin Klein", "rb": "Ray-Ban",
  "wd": "Western Digital", "hynix": "SK Hynix", "sate": "Satellite", "boox": "Onyx Boox", "redmi": "Xiaomi",
  "poco": "Xiaomi", "iphone": "Apple", "airpods": "Apple", "ryzen": "AMD", "core i3": "Intel",
  "core i5": "Intel", "core i7": "Intel", "core i9": "Intel", "xeon": "Intel", "g shock": "Casio",
  "c idea": "C Idea", "cidea": "C Idea", "meta ray ban": "Ray-Ban", "christian dior": "Dior", "goorin": "Goorin Bros",
  "ermenegildo zegna": "Zegna", "chelles": "De Chelles", "a gold": "A'Gold", "rabanne": "Paco Rabanne", "jean paul": "Jean Paul Gaultier",
};

const palavrasDe = (t) => semAcento(t).replace(/['’´`]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const marcasPorPalavra = new Map(); // primeira palavra -> [[palavras, marca]], da mais comprida para a mais curta
for (const [texto, marca] of [...MARCAS.split(/[|\n]+/).map((m) => [m, m]), ...Object.entries(APELIDOS)]) {
  const palavras = palavrasDe(texto), [primeira] = palavras;
  if (!marcasPorPalavra.has(primeira)) marcasPorPalavra.set(primeira, []);
  marcasPorPalavra.get(primeira).push([palavras, marca]);
}
for (const lista of marcasPorPalavra.values()) lista.sort((a, b) => b[0].length - a[0].length);

// A marca que aparece primeiro no nome, ou '' se nenhuma for conhecida.
function marcaDe(nome) {
  const palavras = palavrasDe(nome);
  for (let i = 0; i < palavras.length; i++) {
    const achada = marcasPorPalavra.get(palavras[i])?.find(([p]) => p.every((x, n) => palavras[i + n] === x));
    if (achada) return achada[1];
  }
  return '';
}
const marcaPassa = (marca, escolhida) => !escolhida || (escolhida === '-' ? !marca : marca === escolhida);
// Preenche o menu só com as marcas que existem nestas ofertas. A escolhida continua, se ainda existir.
function desenharMarcas(menu, ofertas) {
  const contas = new Map(), escolhida = menu.value;
  for (const { marca } of ofertas) contas.set(marca, (contas.get(marca) || 0) + 1);
  const semMarca = contas.get('');
  contas.delete('');
  const opcao = (valor, texto, n) => `<option value="${esc(valor)}">${esc(texto)} (${n.toLocaleString('pt-BR')})</option>`;
  menu.innerHTML = '<option value="">Todas</option>' + [...contas].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')).map(([m, n]) => opcao(m, m, n)).join('')
    + (semMarca ? opcao('-', 'Marca não identificada', semMarca) : '');
  menu.value = escolhida;
  if (menu.selectedIndex < 0) menu.value = '';
}
