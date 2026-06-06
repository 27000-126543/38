const LEVEL_BUDGET_RATE = {
  national: 8000,
  provincial: 5000,
  municipal: 3000,
  county: 1500,
};

const APPROVAL_THRESHOLD_RATE = 0.1;

export function calculateBudgetByLevel(level, area) {
  const rate = LEVEL_BUDGET_RATE[level] || LEVEL_BUDGET_RATE.county;
  return Math.round(rate * area);
}

export function calculateProgressDeviation(planned, actual) {
  if (!planned || planned === 0) return 0;
  const deviation = ((actual - planned) / planned) * 100;
  return Math.round(deviation * 100) / 100;
}

export function calculateMaterialDifference(origPrice, newPrice, qty) {
  const originalTotal = origPrice * qty;
  const newTotal = newPrice * qty;
  const priceDifference = Math.round(newTotal - originalTotal);
  const differenceRate =
    originalTotal === 0 ? 0 : Math.round((priceDifference / originalTotal) * 10000) / 100;
  const requiresApproval = Math.abs(differenceRate) >= APPROVAL_THRESHOLD_RATE * 100;
  return { priceDifference, differenceRate, requiresApproval };
}

export function detectDesignConflicts(structuralChanges, heritageLevel) {
  const points = [];
  if (structuralChanges) {
    points.push("涉及结构变更，需进行结构专项论证审批");
    if (heritageLevel === "national") {
      points.push("国家级文物结构变更需报国家文物局审批");
    } else if (heritageLevel === "provincial") {
      points.push("省级文物结构变更需报省级文物部门复核");
    }
    points.push("结构尺寸偏差需现场实测并出具专项方案");
  }
  return {
    conflictDetected: points.length > 0,
    conflictPoints: points,
  };
}

export function evaluateAcceptance(standards) {
  if (!standards || standards.length === 0) {
    return { result: "pending", passedCount: 0, totalCount: 0, passRate: 0 };
  }
  const passedCount = standards.filter((s) => s.passed === true).length;
  const failedCount = standards.filter((s) => s.passed === false).length;
  const totalCount = standards.length;
  const passRate = Math.round((passedCount / totalCount) * 100);
  let result = "pending";
  if (failedCount > 0) {
    result = "unqualified";
  } else if (passedCount === totalCount) {
    result = "qualified";
  }
  return { result, passedCount, totalCount, passRate };
}

export function generateId(prefix) {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${timestamp}${random}`;
}
