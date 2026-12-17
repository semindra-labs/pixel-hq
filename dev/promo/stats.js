// Prints public install numbers and Marketplace search positions: node dev/promo/stats.js
const ID = 'semindra-labs.pixel-hq';
const TERMS = ['pixel hq', 'pixel office', 'pixel agents', 'claude agents', 'claude code agents', 'claude code', 'agent monitor'];
async function query(criteria, pageSize = 100) {
  const r = await fetch('https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json;api-version=7.2-preview.1' },
    body: JSON.stringify({ filters: [{ criteria, pageSize, pageNumber: 1, sortBy: 0 }], flags: 914 }),
  });
  if (!r.ok) throw new Error(`Marketplace answered ${r.status}`);
  return (await r.json()).results[0].extensions;
}
(async () => {
  console.log(new Date().toISOString().slice(0, 10));
  const [me] = await query([{ filterType: 7, value: ID }]);
  const stat = (n) => (me.statistics.find((s) => s.statisticName === n) || { value: 0 }).value;
  console.log(`Marketplace  installs ${stat('install')}, ratings ${stat('ratingcount')}`);
  const vsx = await (await fetch('https://open-vsx.org/api/' + ID.replace('.', '/'))).json();
  console.log(`Open VSX     downloads ${vsx.downloadCount}`);
  for (const t of TERMS) {
    const list = await query([{ filterType: 8, value: 'Microsoft.VisualStudio.Code' }, { filterType: 10, value: t }]);
    const i = list.findIndex((x) => `${x.publisher.publisherName}.${x.extensionName}` === ID);
    console.log(`Search "${t}": ${i < 0 ? 'not in the top ' + list.length : '#' + (i + 1)}`);
  }
})();
