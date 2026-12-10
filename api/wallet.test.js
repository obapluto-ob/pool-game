const assert = require('node:assert/strict');
const test = require('node:test');
const { purchaseItem } = require('./wallet');

function makeDatabase(initialWallet, staleFirstTransaction = false) {
  let wallet = initialWallet;
  let transactionCount = 0;
  return {
    get transactionCount() {
      return transactionCount;
    },
    ref(path) {
      assert.equal(path, '/wallets/test-user');
      return {
        async transaction(update) {
          transactionCount += 1;
          if (staleFirstTransaction && transactionCount === 1) {
            return { committed: false, snapshot: { val: () => ({ balance: 0 }) } };
          }
          const updated = update(wallet);
          if (updated === undefined) {
            return { committed: false, snapshot: { val: () => wallet } };
          }
          wallet = updated;
          return { committed: true, snapshot: { val: () => wallet } };
        },
        async once() {
          return { val: () => wallet };
        }
      };
    }
  };
}

test('purchase retries when a fresh wallet read shows sufficient credits', async () => {
  const database = makeDatabase({
    balance: 1000,
    inventory: {},
    transactions: {}
  }, true);

  const result = await purchaseItem(database, {
    uid: 'test-user',
    profile: {}
  }, {
    category: 'cues',
    itemId: 'phantom',
    requestId: 'test-purchase-001'
  });

  assert.equal(database.transactionCount, 2);
  assert.equal(result.balance, 500);
  assert.deepEqual(result.inventory.cues, ['phantom']);
});

test('purchase reports insufficient credits from the fresh wallet balance', async () => {
  const database = makeDatabase({
    balance: 0,
    inventory: {},
    transactions: {}
  });

  await assert.rejects(
    purchaseItem(database, {
      uid: 'test-user',
      profile: {}
    }, {
      category: 'cues',
      itemId: 'phantom',
      requestId: 'test-purchase-002'
    }),
    (error) => error.status === 409
      && error.message === 'Not enough wallet credits. Available: 0; required: 500.'
  );
  assert.equal(database.transactionCount, 1);
});
