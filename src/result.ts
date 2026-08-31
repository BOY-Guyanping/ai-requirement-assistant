export function getRequirementError(requirement: string): string | null {
  if (!requirement.trim()) {
    return '请先输入需求内容。'
  }

  return null
}
