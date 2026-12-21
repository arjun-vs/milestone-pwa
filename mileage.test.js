// Run with: node mileage.test.js   (port these cases to JUnit for the Android app)
const assert = require('assert'), {segments} = require('./mileage.js');
const e = (id, odo, qty, x = {}) => ({id, vid: 'a', odo, qty, cost: qty * 100, full: true, ...x});
const run = (v, list) => segments({id: 'a', ...v}, list).map(s => [s.id, s.km, s.units, s.eff]);
// partial fill is added in; a skipped entry breaks the chain
assert.deepEqual(run({fuel: 'petrol'}, [e(1, 1000, 30), e(2, 1200, 10, {full: false}), e(3, 1600, 20), e(4, 2000, 5, {missed: true}), e(5, 2200, 10)]), [[3, 600, 30, 20], [5, 200, 10, 20]]);
// EV: battery level change is taken out of the energy added
assert.deepEqual(run({fuel: 'ev', cap: 40}, [e(1, 100, 10, {soc: 80}), e(2, 240, 28, {soc: 100}), e(3, 310, 2, {soc: 80})]), [[2, 140, 20, 7], [3, 70, 10, 7]]);
// one full tank alone gives no mileage
assert.deepEqual(run({fuel: 'diesel'}, [e(1, 500, 40)]), []);
console.log('All mileage tests pass');
