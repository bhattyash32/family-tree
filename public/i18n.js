'use strict';

/* ======================================================================
   Language support: English / Gujarati (ગુજરાતી).
   - t('English text', {vars})   UI strings; English text is the key
   - guDigits / num               Gujarati digits (૦-૯) in Gujarati mode
   - nameIn / placeIn             a person's or a place's Gujarati spelling
   - translit                     English spelling -> Gujarati letters (suggestions)
   - relGu                        Gujarati kinship words (kaka, mama, foi, masi…)
   The map page is intentionally left in English.
   ====================================================================== */

const I18N = {
  lang: 'en',
  get gu() {
    return this.lang === 'gu';
  },
};

const GU_DIGITS = '૦૧૨૩૪૫૬૭૮૯';
const guDigits = (s) => String(s ?? '').replace(/[0-9]/g, (d) => GU_DIGITS[d]);
/** a number (or any text with digits) in the current language's digits */
const num = (s) => (I18N.gu ? guDigits(s) : String(s ?? ''));

const GU_MONTHS = ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'];
const GU_MONTHS_SHORT = ['જાન્યુ', 'ફેબ્રુ', 'માર્ચ', 'એપ્રિ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગ', 'સપ્ટે', 'ઓક્ટો', 'નવે', 'ડિસે'];
const GU_DOW = ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'];

/** Gujarati ordinal (feminine, as in "૨૫મી વર્ષગાંઠ") */
const guOrdinal = (n) => {
  const special = { 1: 'પહેલી', 2: 'બીજી', 3: 'ત્રીજી', 4: 'ચોથી', 6: 'છઠ્ઠી' };
  return special[n] || `${guDigits(n)}મી`;
};

/* ------------------------------------------------------------ UI strings */

const GU = {
  // top bar & navigation
  'Family Tree': 'કુટુંબ વૃક્ષ',
  Tree: 'વૃક્ષ',
  People: 'સભ્યો',
  'People list': 'સભ્યોની યાદી',
  Map: 'નકશો',
  Dates: 'તારીખો',
  'Birthdays & anniversaries': 'જન્મદિવસ અને વર્ષગાંઠ',
  Stats: 'આંકડા',
  'Family statistics': 'કુટુંબના આંકડા',
  'Search family…': 'કુટુંબમાં શોધો…',
  'Go to home person': 'મુખ્ય વ્યક્તિ પર જાઓ',
  'Switch to dark mode': 'ડાર્ક મોડ ચાલુ કરો',
  'Switch to light mode': 'લાઇટ મોડ ચાલુ કરો',
  'Toggle dark mode': 'ડાર્ક મોડ બદલો',
  'Switch to Gujarati': 'ગુજરાતીમાં બદલો',
  'Switch to English': 'અંગ્રેજીમાં બદલો',
  More: 'વધુ',
  'How are we related?': 'આપણે શું સગા થઈએ?',
  'Picture of the tree': 'વૃક્ષનું ચિત્ર',
  'Download as image (PNG)': 'ચિત્ર તરીકે ડાઉનલોડ કરો (PNG)',
  'Download as vector (SVG)': 'વેક્ટર તરીકે ડાઉનલોડ કરો (SVG)',
  'Print / save as PDF': 'પ્રિન્ટ / PDF તરીકે સાચવો',
  Data: 'ડેટા',
  'Export backup (JSON)': 'બેકઅપ ડાઉનલોડ કરો (JSON)',
  'Export GEDCOM (.ged)': 'GEDCOM ડાઉનલોડ કરો (.ged)',
  'Import backup or GEDCOM…': 'બેકઅપ કે GEDCOM ઉમેરો…',
  'Fit tree to screen': 'આખું વૃક્ષ સ્ક્રીનમાં બતાવો',
  'Gujarati place names…': 'ગામ-શહેરનાં ગુજરાતી નામ…',
  'Add person': 'વ્યક્તિ ઉમેરો',

  // empty state & docks
  'Plant your family tree': 'તમારું કુટુંબ વૃક્ષ વાવો',
  'Start with yourself, then grow outward — add parents, grandparents, partners, children and cousins. Click any person to see their story.':
    'પોતાનાથી શરૂ કરો, પછી આગળ વધો — માતા-પિતા, દાદા-દાદી, જીવનસાથી, સંતાનો અને પિતરાઈઓ ઉમેરો. કોઈ પણ વ્યક્તિ પર ક્લિક કરી તેમની વાત જુઓ.',
  'Add the first person': 'પહેલી વ્યક્તિ ઉમેરો',
  'or import a backup or GEDCOM file': 'અથવા બેકઅપ કે GEDCOM ફાઇલ ઉમેરો',
  'How many generations of ancestors to show': 'પૂર્વજોની કેટલી પેઢી બતાવવી',
  'How many generations of descendants to show': 'વંશજોની કેટલી પેઢી બતાવવી',
  Ancestors: 'પૂર્વજો',
  Descendants: 'વંશજો',
  'Anc.': 'પૂર્વજ',
  'Desc.': 'વંશજ',
  'Fewer ancestor generations': 'પૂર્વજોની ઓછી પેઢી',
  'More ancestor generations': 'પૂર્વજોની વધુ પેઢી',
  'Fewer descendant generations': 'વંશજોની ઓછી પેઢી',
  'More descendant generations': 'વંશજોની વધુ પેઢી',
  'Show aunts, uncles, cousins and in-laws': 'કાકા, મામા, ફોઈ, માસી, પિતરાઈ અને સાસરિયાં બતાવો',
  Extended: 'વિસ્તૃત',
  'Zoom in': 'મોટું કરો',
  'Zoom out': 'નાનું કરો',
  'Fit to screen': 'સ્ક્રીનમાં બંધબેસતું કરો',
  'Center on selected person': 'પસંદ કરેલી વ્યક્તિને વચ્ચે લાવો',
  'Showing aunts, uncles, cousins and in-laws': 'કાકા, મામા, પિતરાઈ અને સાસરિયાં બતાવાય છે',
  'Showing direct family only': 'ફક્ત સીધું કુટુંબ બતાવાય છે',
  'Close details': 'વિગતો બંધ કરો',
  Close: 'બંધ કરો',

  // cards
  'Home person': 'મુખ્ય વ્યક્તિ',
  'Add parent': 'માતા/પિતા ઉમેરો',
  'Add partner': 'જીવનસાથી ઉમેરો',
  'Add child': 'સંતાન ઉમેરો',
  '{n} person': '{n} વ્યક્તિ',
  '{n} people': '{n} વ્યક્તિ',
  'Start your story': 'તમારી વાત શરૂ કરો',
  Unnamed: 'નામ વગર',
  'Born {y}': 'જન્મ {y}',
  'Died {y}': 'અવસાન {y}',
  Deceased: 'સ્વર્ગસ્થ',
  '{n} years': '{n} વર્ષ',
  '{n} years old': '{n} વર્ષ',

  // panel
  Born: 'જન્મ',
  Died: 'અવસાન',
  Lived: 'આયુષ્ય',
  Age: 'ઉંમર',
  Occupation: 'વ્યવસાય',
  'Born as': 'જન્મનું નામ',
  'Date unknown': 'તારીખ અજાણ',
  Partner: 'જીવનસાથી',
  Partners: 'જીવનસાથીઓ',
  Parents: 'માતા-પિતા',
  Children: 'સંતાનો',
  Siblings: 'ભાઈ-બહેન',
  half: 'ઓરમાન',
  'How are they related?': 'શું સગા થાય?',
  'Not linked to {name}': '{name} સાથે જોડાયેલ નથી',
  Male: 'પુરુષ',
  Female: 'સ્ત્રી',
  Other: 'અન્ય',
  'In memory': 'સ્વર્ગસ્થ',
  'Already has two parents': 'માતા અને પિતા બંને ઉમેરાઈ ગયાં છે',
  'Add a parent first': 'પહેલાં માતા કે પિતા ઉમેરો',
  Parent: 'માતા/પિતા',
  Child: 'સંતાન',
  Sibling: 'ભાઈ/બહેન',
  About: 'પરિચય',
  'Story & notes': 'વાતો અને નોંધ',
  'Life timeline': 'જીવનયાત્રા',
  Family: 'કુટુંબ',
  Delete: 'કાઢી નાખો',
  'Set as home': 'મુખ્ય વ્યક્તિ બનાવો',
  Edit: 'ફેરફાર કરો',
  'ended {date}': 'અંત {date}',
  ' · age {n}': ' · ઉંમર {n}',
  '{name} is now the home person': '{name} હવે મુખ્ય વ્યક્તિ છે',
  'Delete {name}?': '{name}ને કાઢી નાખવા છે?',
  'They will be removed from the tree and unlinked from their parents, partners and children. Their relatives stay in the tree. This cannot be undone (unless you have an exported backup).':
    'તેમને વૃક્ષમાંથી કાઢી નાખવામાં આવશે અને માતા-પિતા, જીવનસાથી તથા સંતાનો સાથેનું જોડાણ તૂટી જશે. તેમનાં સગાં વૃક્ષમાં રહેશે. આ પાછું ફેરવી શકાશે નહીં (સિવાય કે તમારી પાસે બેકઅપ હોય).',
  '{name} was removed': '{name}ને કાઢી નાખ્યા',

  // timeline
  'Married {name}': '{name} સાથે લગ્ન',
  'Engaged to {name}': '{name} સાથે સગાઈ',
  'Together with {name}': '{name} સાથે જીવન શરૂ',
  'Divorced from {name}': '{name} સાથે છૂટાછેડા',
  'Separated from {name}': '{name}થી અલગ થયા',
  '{rel} {name} died': '{rel} {name}નું અવસાન',
  '{rel} {name} born': '{rel} {name}નો જન્મ',
  husband: 'પતિ',
  wife: 'પત્ની',
  partner: 'જીવનસાથી',
  son: 'દીકરા',
  daughter: 'દીકરી',
  child: 'સંતાન',
  father: 'પિતા',
  mother: 'માતા',
  parent: 'માતા/પિતા',

  // event, partner and parent types
  'Lived in / moved': 'રહેઠાણ / સ્થળાંતર',
  Education: 'શિક્ષણ',
  Graduation: 'પદવી',
  'Job / career': 'નોકરી / વ્યવસાય',
  'Military service': 'લશ્કરી સેવા',
  Emigrated: 'વિદેશ ગયા',
  Immigrated: 'અહીં આવી વસ્યા',
  'Religious ceremony': 'ધાર્મિક વિધિ',
  Retired: 'નિવૃત્ત થયા',
  'Award / achievement': 'પુરસ્કાર / સિદ્ધિ',
  Health: 'આરોગ્ય',
  'Other event': 'અન્ય પ્રસંગ',
  Married: 'પરિણીત',
  Engaged: 'સગાઈ થયેલ',
  Divorced: 'છૂટાછેડા',
  Separated: 'અલગ થયેલ',
  Birth: 'જન્મથી',
  Adoptive: 'દત્તક',
  Step: 'સાવકા',
  Foster: 'પાલક',

  // how are we related?
  From: 'કોના',
  To: 'કોણ',
  Swap: 'અદલાબદલી',
  'Pick two different people.': 'બે જુદી વ્યક્તિ પસંદ કરો.',
  "{b} and {a} aren't connected in the tree yet.": '{b} અને {a} હજી વૃક્ષમાં જોડાયેલ નથી.',
  'common ancestor': 'સામાન્ય પૂર્વજ',
  'Add at least two people first': 'પહેલાં ઓછામાં ઓછી બે વ્યક્તિ ઉમેરો',

  // quick add & form
  'This person already has two parents': 'આ વ્યક્તિનાં માતા અને પિતા બંને ઉમેરાઈ ગયાં છે',
  'Add a parent of {name}': '{name}નાં માતા/પિતા ઉમેરો',
  'Add a partner of {name}': '{name}ના જીવનસાથી ઉમેરો',
  'Add a child of {name}': '{name}નું સંતાન ઉમેરો',
  'Add a sibling of {name}': '{name}નાં ભાઈ/બહેન ઉમેરો',
  'Edit {name}': '{name} — ફેરફાર',
  'Add a family member': 'કુટુંબના સભ્ય ઉમેરો',
  'Add the first person — perhaps you!': 'પહેલી વ્યક્તિ ઉમેરો — કદાચ તમે પોતે!',
  'Upload a photo': 'ફોટો ઉમેરો',
  Photo: 'ફોટો',
  'First name': 'નામ',
  'Last name': 'અટક',
  'Birth surname': 'જન્મની અટક',
  '(if different)': '(જો જુદી હોય)',
  Nickname: 'હુલામણું નામ',
  'Remove photo': 'ફોટો કાઢો',
  'In Gujarati': 'ગુજરાતીમાં',
  'Fill from English': 'અંગ્રેજી પરથી ભરો',
  'Leave empty to spell it automatically from the English name.': 'ખાલી રાખશો તો અંગ્રેજી નામ પરથી આપમેળે લખાશે.',
  Gender: 'જાતિ',
  Unknown: 'અજાણ',
  'Pick a birth date': 'જન્મ તારીખ પસંદ કરો',
  'Pick a date': 'તારીખ પસંદ કરો',
  Birthplace: 'જન્મસ્થળ',
  'Town, country': 'ગામ / શહેર',
  'This person has passed away': 'આ વ્યક્તિ સ્વર્ગસ્થ છે',
  'Place of death': 'અવસાન સ્થળ',
  'e.g. Teacher, farmer, engineer': 'જેમ કે શિક્ષક, ખેડૂત, એન્જિનિયર',
  'Notes & stories': 'નોંધ અને વાતો',
  'Memories, anecdotes, where they lived, anything worth remembering…': 'યાદો, પ્રસંગો, ક્યાં રહ્યા, યાદ રાખવા જેવું બધું…',
  'Type of parent': 'માતા/પિતાનો પ્રકાર',
  'Partners & marriages': 'જીવનસાથી અને લગ્ન',
  'Link a partner': 'જીવનસાથી જોડો',
  'Life events': 'જીવનના પ્રસંગો',
  'Add life event': 'પ્રસંગ ઉમેરો',
  Cancel: 'રદ કરો',
  Save: 'સાચવો',
  '— None —': '— કોઈ નહીં —',
  'Unlink partner': 'જીવનસાથીનું જોડાણ કાઢો',
  Relationship: 'સંબંધ',
  'Engaged on': 'સગાઈની તારીખ',
  'Together since': 'ક્યારથી સાથે',
  'Wedding date': 'લગ્નની તારીખ',
  Place: 'સ્થળ',
  'Divorced on': 'છૂટાછેડાની તારીખ',
  'Separated on': 'અલગ થયાની તારીખ',
  '+ Link a partner…': '+ જીવનસાથી જોડો…',
  'Schooling, jobs, moves, migrations, military service, awards… they appear on the life timeline and the map.':
    'અભ્યાસ, નોકરી, સ્થળાંતર, વિદેશગમન, પુરસ્કાર… આ બધું જીવનયાત્રા અને નકશા પર દેખાશે.',
  'Event type': 'પ્રસંગનો પ્રકાર',
  'Details, e.g. Studied engineering at …': 'વિગત, જેમ કે … માં એન્જિનિયરિંગ કર્યું',
  'Remove event': 'પ્રસંગ કાઢો',
  Date: 'તારીખ',
  'Please choose an image file': 'કૃપા કરી ચિત્રની ફાઇલ પસંદ કરો',
  'Could not read that image': 'એ ચિત્ર વાંચી શકાયું નહીં',
  'Please enter at least a first or last name.': 'કૃપા કરી ઓછામાં ઓછું નામ કે અટક લખો.',
  'Changes saved': 'ફેરફાર સચવાઈ ગયા',
  '{name} was added to the tree': '{name} વૃક્ષમાં ઉમેરાયા',

  // date picker
  Previous: 'પાછળ',
  Next: 'આગળ',
  'How precisely is this date known?': 'આ તારીખ કેટલી ચોક્કસ ખબર છે?',
  Exact: 'ચોક્કસ',
  Month: 'મહિનો',
  Year: 'વર્ષ',
  Today: 'આજે',
  Clear: 'કાઢો',
  'Clear date': 'તારીખ કાઢો',
  'Jump to year, e.g. 1872': 'વર્ષ લખો, જેમ કે 1872',

  // confirm, search, import
  Confirm: 'હા',
  'No one matches “{q}”': '“{q}” સાથે કોઈ મળતું નથી',
  'Replace your current tree?': 'હાલનું વૃક્ષ બદલી નાખવું છે?',
  'This {kind} contains {n} people. Importing it replaces everything currently in your tree (a backup copy of the current data is kept on the server).':
    'આ {kind}માં {n} વ્યક્તિ છે. તે ઉમેરવાથી તમારા હાલના વૃક્ષની બધી માહિતી બદલાઈ જશે (હાલની માહિતીની બેકઅપ નકલ સર્વર પર રહેશે).',
  'GEDCOM file': 'GEDCOM ફાઇલ',
  backup: 'બેકઅપ',
  Import: 'ઉમેરો',
  'Imported {n} people': '{n} વ્યક્તિ ઉમેરાઈ',
  'That file is not valid JSON': 'એ ફાઇલ માન્ય JSON નથી',
  'Could not load your tree: {msg}': 'તમારું વૃક્ષ ખૂલી શક્યું નહીં: {msg}',

  // export
  'The family of {name}': '{name}નું કુટુંબ',
  '{n} people shown': '{n} વ્યક્તિ દર્શાવેલ',
  'Add some people first': 'પહેલાં થોડી વ્યક્તિ ઉમેરો',
  'Tree saved as SVG': 'વૃક્ષ SVG તરીકે સચવાયું',
  'Tree saved as PNG': 'વૃક્ષ PNG તરીકે સચવાયું',
  'The tree is too large for an image — try SVG instead': 'ચિત્ર માટે વૃક્ષ બહુ મોટું છે — SVG અજમાવો',
  'Could not create the image': 'ચિત્ર બની શક્યું નહીં',

  // people list
  'No one here yet — add people from the tree.': 'હજી અહીં કોઈ નથી — વૃક્ષમાંથી વ્યક્તિ ઉમેરો.',
  'Filter by name, place, job…': 'નામ, સ્થળ, વ્યવસાયથી શોધો…',
  Everyone: 'બધા',
  Living: 'હયાત',
  'Missing info': 'અધૂરી માહિતી',
  Name: 'નામ',
  Relation: 'સંબંધ',
  '{a} of {b}': '{b}માંથી {a}',
  'No one matches these filters.': 'આ શરતો સાથે કોઈ મળતું નથી.',
  'no {what}': '{what} નથી',
  'birth date': 'જન્મ તારીખ',
  birthplace: 'જન્મસ્થળ',
  parents: 'માતા-પિતા',
  'death date': 'અવસાન તારીખ',
  photo: 'ફોટો',
  'People list saved as CSV': 'સભ્યોની યાદી CSV તરીકે સચવાઈ',

  // stats
  'Statistics appear once you have added some people.': 'થોડી વ્યક્તિ ઉમેર્યા પછી આંકડા દેખાશે.',
  'A snapshot of everything in your tree.': 'તમારા વૃક્ષની બધી માહિતીની એક ઝલક.',
  Generations: 'પેઢીઓ',
  Couples: 'દંપતી',
  Places: 'સ્થળો',
  'Births by decade': 'દાયકા પ્રમાણે જન્મ',
  Lives: 'જીવન',
  'Oldest living': 'સૌથી મોટા હયાત',
  Youngest: 'સૌથી નાના',
  'Longest life': 'સૌથી લાંબું આયુષ્ય',
  'Average lifespan': 'સરેરાશ આયુષ્ય',
  'years, across {n} with both dates': 'વર્ષ, બંને તારીખ ધરાવતી {n} વ્યક્તિમાં',
  'Add birth and death dates to see ages and lifespans.': 'ઉંમર અને આયુષ્ય જોવા જન્મ અને અવસાન તારીખ ઉમેરો.',
  'Not recorded': 'નોંધાયેલ નથી',
  'Family names': 'અટકો',
  'First names': 'નામ',
  Birthplaces: 'જન્મસ્થળો',
  'How complete is the tree?': 'વૃક્ષ કેટલું પૂરું છે?',
  'Birth dates': 'જન્મ તારીખો',
  'Linked to a parent': 'માતા/પિતા સાથે જોડાયેલ',
  Photos: 'ફોટા',
  'Not enough information yet.': 'હજી પૂરતી માહિતી નથી.',
  'Add birth dates to see when your family was born.': 'કુટુંબ ક્યારે જન્મ્યું તે જોવા જન્મ તારીખ ઉમેરો.',
  '{n} births': '{n} જન્મ',
  '{n} birth': '{n} જન્મ',
  '{d}s': '{d}નો દાયકો',
  '{n} of {m}': '{m}માંથી {n}',

  // dates
  'The next twelve months, from dates with a known day.': 'આવતા બાર મહિના, જેની ચોક્કસ તારીખ ખબર છે.',
  All: 'બધું',
  Birthdays: 'જન્મદિવસ',
  Anniversaries: 'વર્ષગાંઠ',
  Remembrance: 'સ્મરણ',
  '{name} turns {n}': '{name}ને {n} વર્ષ પૂરાં થશે',
  'First birthday!': 'પહેલો જન્મદિવસ!',
  '{name} was born {n} years ago': '{name}નો જન્મ {n} વર્ષ પહેલાં થયો હતો',
  'Remembering {name}': '{name}નું સ્મરણ',
  'Passed away {n} years ago, {date}': '{n} વર્ષ પહેલાં અવસાન, {date}',
  '{a} & {b} — {nth} anniversary': '{a} અને {b} — લગ્નની {nth} વર્ષગાંઠ',
  '{how} {date}': '{how} {date}',
  'Nothing in this category.': 'આ વિભાગમાં કંઈ નથી.',
  'Add full birth dates (day, month and year) and wedding dates to see upcoming birthdays and anniversaries here.':
    'આવનારા જન્મદિવસ અને વર્ષગાંઠ અહીં જોવા પૂરી જન્મ તારીખ (દિવસ, મહિનો, વર્ષ) અને લગ્નની તારીખ ઉમેરો.',
  Tomorrow: 'આવતી કાલે',
  'In {n} days': '{n} દિવસમાં',
  'Next week': 'આવતા અઠવાડિયે',
  'Today: {text}': 'આજે: {text}',

  // place names dialog
  'Places in Gujarati': 'સ્થળોનાં ગુજરાતી નામ',
  'How each place is written when the app is in Gujarati. Empty boxes are spelled automatically.':
    'એપ ગુજરાતીમાં હોય ત્યારે દરેક સ્થળ કેવી રીતે લખાશે. ખાલી ખાનાં આપમેળે લખાશે.',
  'No places in the tree yet.': 'વૃક્ષમાં હજી કોઈ સ્થળ નથી.',
  'Place names saved': 'સ્થળોનાં નામ સચવાયાં',
};

/** translate a UI string; English text is the key, {name}-style placeholders are filled in */
function t(en, vars) {
  let s = I18N.gu && GU[en] !== undefined ? GU[en] : en;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/* -------------------------------------------- English -> Gujarati letters */

const TR_CONS = [
  ['ksh', 'ક્ષ'], ['chh', 'છ'], ['shr', 'શ્ર'], ['gny', 'જ્ઞ'], ['gn', 'જ્ઞ'],
  ['kh', 'ખ'], ['gh', 'ઘ'], ['ch', 'ચ'], ['jh', 'ઝ'], ['th', 'થ'], ['dh', 'ધ'],
  ['ph', 'ફ'], ['bh', 'ભ'], ['sh', 'શ'], ['tt', 'ટ્ટ'], ['dd', 'ડ્ડ'],
  ['k', 'ક'], ['g', 'ગ'], ['c', 'ક'], ['j', 'જ'], ['z', 'ઝ'], ['t', 'ત'], ['d', 'દ'], ['n', 'ન'],
  ['p', 'પ'], ['f', 'ફ'], ['b', 'બ'], ['m', 'મ'], ['y', 'ય'], ['r', 'ર'], ['l', 'લ'],
  ['v', 'વ'], ['w', 'વ'], ['s', 'સ'], ['h', 'હ'], ['x', 'ક્સ'], ['q', 'ક'],
];
const TR_VOW = [
  // [latin, independent, matra]
  ['aa', 'આ', 'ા'], ['ai', 'ઐ', 'ૈ'], ['au', 'ઔ', 'ૌ'], ['ee', 'ઈ', 'ી'], ['ii', 'ઈ', 'ી'], ['oo', 'ઊ', 'ૂ'],
  ['uu', 'ઊ', 'ૂ'], ['ou', 'ઔ', 'ૌ'], ['a', 'અ', ''], ['i', 'ઇ', 'િ'], ['u', 'ઉ', 'ુ'], ['e', 'એ', 'ે'], ['o', 'ઓ', 'ો'],
];
const HALANT = '્';

// common endings of Gujarati names, written the usual way
const TR_SUFFIX = [
  ['shankar', 'શંકર'], ['chandra', 'ચંદ્ર'], ['prasad', 'પ્રસાદ'], ['kumar', 'કુમાર'], ['bhai', 'ભાઈ'], ['behen', 'બહેન'],
  ['ben', 'બેન'], ['lal', 'લાલ'], ['ray', 'રાય'], ['rai', 'રાય'], ['das', 'દાસ'], ['nagar', 'નગર'], ['pur', 'પુર'], ['ji', 'જી'],
];

/** one word, written phonetically: "Rameshbhai" -> "રમેશભાઈ" */
function translitWord(w) {
  const lower = w.toLowerCase();
  const suf = TR_SUFFIX.find(([l]) => lower.endsWith(l) && lower.length >= l.length + 2);
  if (suf) return translitWord(w.slice(0, -suf[0].length)) + suf[1];
  const s = lower;
  let out = '';
  let i = 0;
  let pendingCons = false; // last output was a consonant without a vowel yet
  const match = (list) => list.find(([l]) => s.startsWith(l, i));
  while (i < s.length) {
    const ch = s[i];
    if (!/[a-z]/.test(ch)) {
      out += ch;
      pendingCons = false;
      i++;
      continue;
    }
    // "n"/"m" before another consonant inside a word -> anusvara (Sanjay -> સંજય)
    if ((ch === 'n' || ch === 'm') && pendingCons === false && out && i + 1 < s.length && /[bcdfghjklmnpqrstvwxyz]/.test(s[i + 1]) && !'vwyrlhm'.includes(s[i + 1])) {
      if (s[i + 1] !== ch) {
        out += 'ં';
        i++;
        continue;
      }
    }
    const v = match(TR_VOW);
    if (v) {
      let [lat, ind, mat] = v;
      const atEnd = i + lat.length >= s.length;
      if (pendingCons) {
        if (lat === 'a' && atEnd && s.length > 1) mat = 'ા'; // Meena, Radha: final a is long
        if (lat === 'i' && atEnd) mat = 'ી'; // Gopi
        if (lat === 'ai' && atEnd) mat = 'ાઈ'; // bhai
        out += mat;
      } else {
        if (lat === 'i' && atEnd && out) ind = 'ઈ';
        out += ind;
      }
      pendingCons = false;
      i += lat.length;
      continue;
    }
    const c = match(TR_CONS);
    if (pendingCons) out += HALANT;
    out += c[1];
    pendingCons = true;
    i += c[0].length;
  }
  return out; // a final consonant keeps its inherent sound: Suresh -> સુરેશ
}

/** a whole name or phrase, word by word */
const translit = (text) =>
  String(text || '')
    .split(/(\s+|-)/)
    .map((part) => (/^[A-Za-z]+$/.test(part) ? translitWord(part) : part))
    .join('');

/* ------------------------------------------------------- names and places */

/** a person's field in the current language: Gujarati spelling if given, else spelled from English */
function nameIn(p, field) {
  const en = p[field] || '';
  if (!I18N.gu) return en;
  const gu = p[`${field}Gu`];
  if (gu) return gu;
  return field === 'occupation' ? en : translit(en);
}

/** a place name in the current language */
function placeIn(place) {
  if (!place || !I18N.gu) return place || '';
  const map = (typeof state !== 'undefined' && state.settings && state.settings.placesGu) || {};
  return map[place] || map[place.trim()] || translit(place);
}

/* ------------------------------------------------ Gujarati kinship terms */

// one noun per kinship word; a = how a preceding possessive agrees: h(onorific) m f n
const GU_KIN = {
  F: ['પિતા', 'h'], M: ['માતા', 'h'], P: ['માતા/પિતા', 'h'],
  S: ['દીકરો', 'm'], D: ['દીકરી', 'f'], C: ['સંતાન', 'n'],
  B: ['ભાઈ', 'm'], Z: ['બહેન', 'f'], G: ['ભાઈ/બહેન', 'n'],
  H: ['પતિ', 'h'], W: ['પત્ની', 'f'], X: ['જીવનસાથી', 'n'],
  sF: ['સાવકા પિતા', 'h'], sM: ['સાવકી માતા', 'h'], sP: ['સાવકા વાલી', 'h'],
  sS: ['સાવકો દીકરો', 'm'], sD: ['સાવકી દીકરી', 'f'], sC: ['સાવકું સંતાન', 'n'],
  aF: ['દત્તક પિતા', 'h'], aM: ['દત્તક માતા', 'h'], aP: ['દત્તક વાલી', 'h'],
  aS: ['દત્તક દીકરો', 'm'], aD: ['દત્તક દીકરી', 'f'], aC: ['દત્તક સંતાન', 'n'],
  hB: ['ઓરમાન ભાઈ', 'm'], hZ: ['ઓરમાન બહેન', 'f'], hG: ['ઓરમાન ભાઈ/બહેન', 'n'],
  xH: ['પૂર્વ પતિ', 'h'], xW: ['પૂર્વ પત્ની', 'f'], xX: ['પૂર્વ જીવનસાથી', 'n'],
  eH: ['મંગેતર', 'h'], eW: ['મંગેતર', 'f'], eX: ['મંગેતર', 'n'],
  'F,F': ['દાદા', 'h'], 'F,M': ['દાદી', 'h'], 'M,F': ['નાના', 'h'], 'M,M': ['નાની', 'h'],
  'F,F,F': ['પરદાદા', 'h'], 'F,F,M': ['પરદાદી', 'h'], 'M,F,F': ['પરનાના', 'h'], 'M,F,M': ['પરનાની', 'h'],
  'F,B': ['કાકા', 'h'], 'F,B,W': ['કાકી', 'h'], 'F,Z': ['ફોઈ', 'h'], 'F,Z,H': ['ફુઆ', 'h'],
  'M,B': ['મામા', 'h'], 'M,B,W': ['મામી', 'h'], 'M,Z': ['માસી', 'h'], 'M,Z,H': ['માસા', 'h'],
  'B,S': ['ભત્રીજો', 'm', 'start'], 'B,D': ['ભત્રીજી', 'f', 'start'], 'Z,S': ['ભાણો', 'm', 'start'], 'Z,D': ['ભાણી', 'f', 'start'],
  'B,W': ['ભાભી', 'h'], 'Z,H': ['બનેવી', 'h'],
  'S,W': ['પુત્રવધૂ', 'f'], 'D,H': ['જમાઈ', 'h'],
  'S,S': ['પૌત્ર', 'm'], 'S,D': ['પૌત્રી', 'f'], 'D,S': ['દોહિત્ર', 'm'], 'D,D': ['દોહિત્રી', 'f'],
  'H,F': ['સસરા', 'h'], 'H,M': ['સાસુ', 'h'], 'W,F': ['સસરા', 'h'], 'W,M': ['સાસુ', 'h'],
  'W,B': ['સાળો', 'm'], 'W,Z': ['સાળી', 'f'], 'H,Z': ['નણંદ', 'f'], 'W,Z,H': ['સાઢુ', 'h'],
  'H,B': ['older?', 'h'], 'H,B,W': ['older?W', 'h'],
};
const GU_GEN = { h: 'ના', m: 'નો', f: 'ની', n: 'નું' };
/** the possessive ending before a word: it agrees with that word, and is "ના" before a word that is itself followed by more */
const guGen = (word, isLast) => (isLast ? GU_GEN[word.a] : word.a === 'f' ? 'ની' : 'ના');
const guOblique = (s) => s.split(' ').map((w) => w.replace(/ો$/, 'ા').replace(/ું$/, 'ા')).join(' ');
const gsex = (p, m, f, n) => (p && p.gender === 'male' ? m : p && p.gender === 'female' ? f : n);

/** the code of one step along a path: what `to` is to `from` */
function kinCode(from, to) {
  const A = P(from);
  const B = P(to);
  if ((A.parents || []).includes(to)) {
    const t = (A.parentTypes || {})[to];
    return (t === 'step' ? 's' : t === 'adoptive' || t === 'foster' ? 'a' : '') + gsex(B, 'F', 'M', 'P');
  }
  if ((B.parents || []).includes(from)) {
    const t = (B.parentTypes || {})[from];
    return (t === 'step' ? 's' : t === 'adoptive' || t === 'foster' ? 'a' : '') + gsex(B, 'S', 'D', 'C');
  }
  if ((A.spouses || []).includes(to)) {
    const t = ((A.partnerInfo || {})[to] || {}).type;
    return (t === 'divorced' || t === 'separated' ? 'x' : t === 'engaged' ? 'e' : '') + gsex(B, 'H', 'W', 'X');
  }
  return gsex(B, 'B', 'Z', 'G');
}

const isUp = (c) => c === 'F' || c === 'M' || c === 'P' || c === 'aF' || c === 'aM' || c === 'aP';
const isDown = (c) => c === 'S' || c === 'D' || c === 'C' || c === 'aS' || c === 'aD' || c === 'aC';
const sharedParents = (x, y) => (P(x).parents || []).filter((q) => (P(y).parents || []).includes(q));

/** [{code, from, to}] for a path, with "parent's child" folded into brother/sister */
function kinSteps(path) {
  const steps = [];
  for (let i = 1; i < path.length; i++) steps.push({ code: kinCode(path[i - 1], path[i]), from: path[i - 1], to: path[i] });
  for (let i = 0; i < steps.length - 1; i++) {
    if (isUp(steps[i].code) && isDown(steps[i + 1].code) && steps[i + 1].to !== steps[i].from) {
      const x = steps[i].from;
      const y = steps[i + 1].to;
      const half = sharedParents(x, y).length === 1 && P(x).parents.length === 2 && P(y).parents.length === 2;
      steps.splice(i, 2, { code: gsex(P(y), 'B', 'Z', 'G'), from: x, to: y, half });
    }
  }
  return steps;
}

/** older or younger, by birth date ('' when unknown) */
function olderThan(a, b) {
  const ka = dateKey(P(a).birthDate);
  const kb = dateKey(P(b).birthDate);
  if (ka === null || kb === null || ka === kb) return null;
  return ka < kb;
}

function kinWord(codes, steps, i, j) {
  const key = codes.slice(i, j).join(',');
  const e = GU_KIN[key];
  if (!e) return null;
  if (e[2] === 'start' && i !== 0) return null; // "nephew" only for one's own siblings' children
  let word = e[0];
  if (key === 'H,B' || key === 'H,B,W') {
    const husband = steps[i].to;
    const brother = steps[i + 1].to;
    const older = olderThan(brother, husband);
    word = key === 'H,B' ? (older === null ? 'જેઠ/દિયર' : older ? 'જેઠ' : 'દિયર') : older === null ? 'જેઠાણી/દેરાણી' : older ? 'જેઠાણી' : 'દેરાણી';
  }
  return { t: word, a: e[1] };
}

/**
 * What is B to A, in Gujarati?  -> { label, agr }
 * Built from the same path the English names use, so both always agree on who is who.
 */
function relGu(a, b) {
  if (!P(a) || !P(b)) return { label: '', own: 'ના' };
  if (a === b) return { label: 'પોતે', own: 'ના' };
  const r = relationship(a, b);
  if (!r.path || r.path.length < 2) return { label: '', own: 'ના' };
  const steps = kinSteps(r.path);
  const codes = steps.map((s) => (s.half && steps.length === 1 ? `h${s.code}` : s.code));
  const B = P(b);
  const n = codes.length;

  // far ancestors / descendants: "૫ પેઢી ઉપરના વડદાદા"
  if (n >= 4 && codes.every((c) => c === 'F' || c === 'M' || c === 'P')) {
    return { label: `${guDigits(n)} પેઢી ઉપરના ${gsex(B, 'વડદાદા', 'વડદાદી', 'વડવા')}`, own: 'ના' };
  }
  if (n >= 3 && codes.every((c) => c === 'S' || c === 'D' || c === 'C')) {
    if (n === 3) return gsex(B, { label: 'પ્રપૌત્ર', own: 'નો' }, { label: 'પ્રપૌત્રી', own: 'ની' }, { label: 'પ્રપૌત્ર', own: 'નું' });
    return { label: `${guDigits(n)} પેઢી નીચેના વંશજ`, own: 'ના' };
  }

  // fewest words; on a tie, start from the closest relative ("પિતાના કાકા", not "દાદાના ભાઈ")
  const best = new Array(n + 1).fill(null);
  best[n] = { count: 0, words: [] };
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j <= n; j++) {
      if (!best[j]) continue;
      const w = kinWord(codes, steps, i, j) || (j === i + 1 ? { t: codes[i], a: 'n' } : null);
      if (!w) continue;
      const cand = { count: best[j].count + 1, words: [w, ...best[j].words] };
      if (!best[i] || cand.count < best[i].count) best[i] = cand;
    }
  }
  const words = best[0].words;
  const last = words.length - 1;
  const label = words.map((w, k) => (k < last ? guOblique(w.t) + guGen(words[k + 1], k + 1 === last) : w.t)).join(' ');
  return { label, own: guGen(words[0], last === 0) };
}

/** one step's word ("પિતા", "પત્ની") for the path shown in "How are we related?" */
function stepWordGu(from, to) {
  const code = kinCode(from, to);
  return (GU_KIN[code] || [code])[0];
}

/** "Ravi's uncle" / "રવિના કાકા" */
function relPhrase(ownerName, a, b) {
  if (!I18N.gu) {
    const label = relationship(a, b).label;
    return label ? `${ownerName}'s ${label}` : '';
  }
  const r = relGu(a, b);
  return r.label ? `${ownerName}${r.own} ${r.label}` : '';
}

/* --------------------------------------------- static page text & digits */

const staticText = new Map(); // text node -> English original
const STATIC_ATTRS = ['title', 'placeholder', 'aria-label', 'data-short', 'data-placeholder', 'data-tip'];

function translateStatic() {
  if (!staticText.size) {
    // only the fixed page text; anything drawn by the app is translated when it is drawn
    const DYNAMIC = '#cards, #panelBody, .view-page, #relResult, #placesRows, #partnerRows, #eventRows, .search-results, #toasts, #count, select:not(.type-select)';
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest(DYNAMIC) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const en = n.nodeValue.trim();
      if (en && GU[en] !== undefined) staticText.set(n, { en, raw: n.nodeValue });
    }
    for (const el of document.querySelectorAll(STATIC_ATTRS.map((a) => `[${a}]`).join(','))) {
      el._i18n = {};
      for (const a of STATIC_ATTRS) if (el.hasAttribute(a)) el._i18n[a] = el.getAttribute(a);
    }
  }
  for (const [node, { en, raw }] of staticText) node.nodeValue = raw.replace(en, t(en));
  for (const el of document.querySelectorAll(STATIC_ATTRS.map((a) => `[${a}]`).join(','))) {
    if (!el._i18n) continue;
    for (const [a, en] of Object.entries(el._i18n)) el.setAttribute(a, t(en));
  }
}

/** show every digit in Gujarati while in Gujarati mode (inputs and the map page excluded) */
const SKIP_DIGITS = 'input, textarea, script, style, #page-map, .dp-jump';
function convertDigits(root) {
  if (!I18N.gu) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (/[0-9]/.test(n.nodeValue) && !n.parentElement?.closest(SKIP_DIGITS) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
  });
  const nodes = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
  for (const n of nodes) n.nodeValue = guDigits(n.nodeValue);
}
const digitObserver = new MutationObserver((muts) => {
  if (!I18N.gu) return;
  for (const m of muts) {
    if (m.type === 'characterData') {
      const n = m.target;
      if (/[0-9]/.test(n.nodeValue) && !n.parentElement?.closest(SKIP_DIGITS)) n.nodeValue = guDigits(n.nodeValue);
    } else {
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) {
          if (/[0-9]/.test(n.nodeValue) && !n.parentElement?.closest(SKIP_DIGITS)) n.nodeValue = guDigits(n.nodeValue);
        } else if (n.nodeType === 1 && !n.closest(SKIP_DIGITS)) convertDigits(n);
      }
    }
  }
});
