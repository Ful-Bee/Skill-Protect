"""遗留工具：不要在 references 里放可执行逻辑（应进 scripts 并写清路由）。"""


def count_words(text: str) -> int:
    return len((text or "").split())