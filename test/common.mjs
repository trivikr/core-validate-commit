import assert from 'node:assert/strict'
import { test as nodeTest } from 'node:test'

function runTest (test, callback) {
  let assertionCount = 0
  let plannedAssertions
  let ended = false
  let resolveEnd

  const endPromise = new Promise((resolve) => {
    resolveEnd = resolve
  })
  const subtests = []

  function assertion (method) {
    return (...args) => {
      assertionCount++
      const result = assert[method](...args)
      if (assertionCount === plannedAssertions) resolveEnd()
      return result
    }
  }

  const context = {
    deepEqual: assertion('deepStrictEqual'),
    end: () => {
      if (!ended) {
        ended = true
        resolveEnd()
      }
    },
    equal: assertion('strictEqual'),
    fail: assertion('fail'),
    fails: assertion('fail'),
    match: assertion('match'),
    notEqual: assertion('notStrictEqual'),
    pass: (message) => {
      assertionCount++
      assert.ok(true, message)
      if (assertionCount === plannedAssertions) resolveEnd()
    },
    plan: (count) => {
      plannedAssertions = count
      if (count === assertionCount) resolveEnd()
    },
    same: assertion('deepStrictEqual'),
    strictSame: assertion('deepStrictEqual'),
    test: (name, childCallback) => {
      const subtest = test.test(name, (childTest) => {
        return runTest(childTest, childCallback)
      })
      subtests.push(subtest)
      return subtest
    },
    throws: (callback, expected, message) => {
      if (typeof expected === 'string') expected = { message: expected }
      assertionCount++
      const result = assert.throws(callback, expected, message)
      if (assertionCount === plannedAssertions) resolveEnd()
      return result
    }
  }

  return Promise.resolve(callback(context)).then(async () => {
    await endPromise
    if (plannedAssertions !== undefined) {
      assert.strictEqual(
        assertionCount,
        plannedAssertions,
        `test plan expected ${plannedAssertions} assertions; got ${assertionCount}`
      )
    }

    await Promise.all(subtests)
  })
}

export function test (name, callback) {
  return nodeTest(name, (testContext) => runTest(testContext, callback))
}
