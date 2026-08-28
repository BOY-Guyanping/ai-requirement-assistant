export function getPlaceholderResult(requirement: string): string {
  if (!requirement.trim()) {
    return '请先输入需求内容。'
  }

  return '已收到需求。技术方案生成功能暂未接入。'
}
