"""
Document Comparer Utility
=========================
Compares two labour law documents and identifies amendments, additions,
deletions, and modifications between versions.

Uses a three-stage comparison approach:
  Stage 1: Split documents into logical sections
           - Detect headings (numbered sections, ALL CAPS, Markdown, etc.)
           - Fall back to paragraph-based splitting if no headings found
  Stage 2: Normalize text for consistent comparison
           - Collapse multiple whitespace / blank lines
           - Preserve punctuation and structure
  Stage 3: Use difflib.SequenceMatcher to detect and categorize changes
           - Match sections between documents
           - Classify each as Added, Removed, Modified, or Unchanged

No AI is used in this module — all comparison is rule-based and algorithmic.

Phase 3: Full implementation using difflib.
"""

import re
import json
import sys
import difflib
from typing import Optional


# ─── Constants ────────────────────────────────────────────────────────────────────

# Minimum similarity ratio to consider two sections as "matched"
DEFAULT_SIMILARITY_THRESHOLD = 0.4

# Maximum length for section title (truncated if longer)
MAX_TITLE_LENGTH = 100

# Minimum characters for a line to be considered a heading candidate
MIN_HEADING_LENGTH = 3


# ─── Heading Detection Patterns ───────────────────────────────────────────────────
# Order matters: more specific patterns first

HEADING_PATTERNS = [
    # Markdown headings: # Title, ## Title, etc.
    re.compile(r'^#{1,6}\s+\S'),
    # Numbered sections with dots/parens: "1. Title", "1.1 Title", "1.1.1. Title"
    re.compile(r'^\d+(\.\d+)*[\.\)]\s+\S'),
    # Section/Chapter/Article/Rule references
    re.compile(r'^Section\s+\d+', re.IGNORECASE),
    re.compile(r'^CHAPTER\s+\d+', re.IGNORECASE),
    re.compile(r'^Art(icle|\.?)\s*\d+', re.IGNORECASE),
    re.compile(r'^Rule\s+\d+', re.IGNORECASE),
    re.compile(r'^Schedule\s+\d*', re.IGNORECASE),
    re.compile(r'^Part\s+[IVX\d]+', re.IGNORECASE),
    re.compile(r'^Annexure\s+\d*', re.IGNORECASE),
    # ALL CAPS headings (at least 3 uppercase letters, ending with colon or standalone)
    re.compile(r'^[A-Z][A-Z\s]{2,}:?\s*$'),
    # Title Case headings ending with colon
    re.compile(r'^[A-Z][a-z]+(\s+[A-Z][a-z]+)*:\s*$'),
]


# ─── Stage 1: Section Splitting ───────────────────────────────────────────────────


def _is_heading(line: str) -> bool:
    """
    Check if a line looks like a section heading.

    Matches common legal document heading patterns including:
    numbered sections, chapters, articles, rules, ALL CAPS headings, etc.

    Args:
        line: A single line of text.

    Returns:
        True if the line appears to be a heading.
    """
    stripped = line.strip()
    if not stripped or len(stripped) < MIN_HEADING_LENGTH:
        return False

    for pattern in HEADING_PATTERNS:
        if pattern.match(stripped):
            return True

    return False


def split_into_sections(text: str) -> list[dict]:
    """
    Split document text into logical sections.

    Strategy (in order of priority):
    1. If headings are detected, use them as section delimiters
    2. Otherwise, split by paragraphs (groups of non-empty lines)
    3. As a last resort, treat the entire document as one section

    Args:
        text: Full document text.

    Returns:
        List of dicts, each with 'title' and 'content' keys.
    """
    if not text or not text.strip():
        return []

    lines = text.split('\n')

    # Check if any lines match heading patterns
    has_headings = any(_is_heading(line) for line in lines)

    if has_headings:
        return _split_by_headings(lines)

    # No headings detected — try paragraph-based splitting
    sections = _split_by_paragraphs(text)

    # If still no sections, treat the whole document as one
    if not sections:
        sections = [{'title': 'Full Document', 'content': text.strip()}]

    return sections


def _split_by_headings(lines: list[str]) -> list[dict]:
    """
    Split lines into sections using detected headings as delimiters.

    Each heading starts a new section. Content between headings
    belongs to the preceding heading's section. The heading text
    is also included in the section's content for comparison purposes.

    Args:
        lines: List of text lines.

    Returns:
        List of section dicts with 'title' and 'content'.
    """
    sections = []
    current_title = ""
    current_lines: list[str] = []

    for line in lines:
        if _is_heading(line):
            # Save the previous section
            if current_title:
                # Include the heading line in the content for comparison
                all_lines = [current_title] + current_lines
                content = '\n'.join(all_lines).strip()
                sections.append({
                    'title': current_title.strip()[:MAX_TITLE_LENGTH],
                    'content': content,
                })
            elif current_lines:
                # No heading yet — treat as an introductory section
                content = '\n'.join(current_lines).strip()
                if content:
                    sections.append({
                        'title': content[:MAX_TITLE_LENGTH] or f"Section {len(sections) + 1}",
                        'content': content,
                    })
            current_title = line.strip()
            current_lines = []
        else:
            current_lines.append(line)

    # Save the last section
    if current_title:
        all_lines = [current_title] + current_lines
        content = '\n'.join(all_lines).strip()
        sections.append({
            'title': current_title.strip()[:MAX_TITLE_LENGTH],
            'content': content,
        })
    elif current_lines:
        content = '\n'.join(current_lines).strip()
        if content:
            sections.append({
                'title': content[:MAX_TITLE_LENGTH] or f"Section {len(sections) + 1}",
                'content': content,
            })

    return sections


def _split_by_paragraphs(text: str) -> list[dict]:
    """
    Split text by blank lines into paragraphs.

    Each paragraph becomes a section. The first line of each paragraph
    is used as the section title.

    Args:
        text: Full document text.

    Returns:
        List of section dicts with 'title' and 'content'.
    """
    # Split on one or more blank lines
    paragraphs = re.split(r'\n\s*\n', text)
    sections = []

    for para in paragraphs:
        para = para.strip()
        if not para:
            continue

        first_line = para.split('\n')[0].strip()
        title = first_line[:MAX_TITLE_LENGTH] if first_line else f"Paragraph {len(sections) + 1}"
        sections.append({
            'title': title,
            'content': para,
        })

    return sections


# ─── Stage 2: Text Normalization ──────────────────────────────────────────────────


def normalize_text(text: str) -> str:
    """
    Normalize text for consistent comparison.

    Operations:
    - Collapse multiple spaces into a single space (within lines)
    - Collapse multiple blank lines into a single blank line
    - Strip leading/trailing whitespace from each line
    - Remove leading/trailing whitespace from the whole text
    - Preserve punctuation, case, and structure

    Args:
        text: Raw text to normalize.

    Returns:
        Normalized text string.
    """
    if not text:
        return ""

    # Collapse multiple spaces into one (within lines, not across newlines)
    text = re.sub(r'[^\S\n]+', ' ', text)

    # Collapse 3+ consecutive newlines into 2 (one blank line)
    text = re.sub(r'\n\s*\n\s*\n+', '\n\n', text)

    # Strip each line individually
    lines = text.split('\n')
    lines = [line.strip() for line in lines]
    text = '\n'.join(lines)

    # Remove leading/trailing whitespace
    text = text.strip()

    return text


# ─── Stage 3: Comparison using difflib ────────────────────────────────────────────


def _compute_similarity(text1: str, text2: str) -> float:
    """
    Compute the similarity ratio between two texts using difflib.SequenceMatcher.

    Args:
        text1: First text string.
        text2: Second text string.

    Returns:
        Float between 0.0 (completely different) and 1.0 (identical).
    """
    if not text1 and not text2:
        return 1.0
    if not text1 or not text2:
        return 0.0
    return difflib.SequenceMatcher(None, text1, text2).ratio()


def _generate_diff(old_text: str, new_text: str) -> str:
    """
    Generate a unified diff string between old and new text.

    Args:
        old_text: Original text.
        new_text: Modified text.

    Returns:
        Unified diff string.
    """
    old_lines = old_text.splitlines(keepends=True)
    new_lines = new_text.splitlines(keepends=True)
    diff = difflib.unified_diff(old_lines, new_lines, lineterm='')
    return '\n'.join(diff)


def _match_and_classify(
    old_sections: list[dict],
    new_sections: list[dict],
    similarity_threshold: float = DEFAULT_SIMILARITY_THRESHOLD,
) -> list[dict]:
    """
    Match sections between old and new documents and classify changes.

    Algorithm:
    1. Compute pairwise similarity between all old and new sections
    2. Greedy match: assign the most similar pairs first (highest similarity wins)
    3. Matched pairs with identical content → Unchanged
    4. Matched pairs with different content → Modified
    5. Unmatched old sections → Removed
    6. Unmatched new sections → Added

    The similarity score combines:
    - 40% weight on title similarity (section identification)
    - 60% weight on content similarity (actual text content)

    Args:
        old_sections: List of old document sections (each with 'title' and 'content').
        new_sections: List of new document sections (each with 'title' and 'content').
        similarity_threshold: Minimum combined similarity to consider sections matched.

    Returns:
        List of change dicts with 'type', 'section', 'old_text', 'new_text'.
    """
    changes = []
    matched_old: set[int] = set()
    matched_new: set[int] = set()

    # Build similarity pairs
    pairs = []
    for i, old_s in enumerate(old_sections):
        for j, new_s in enumerate(new_sections):
            title_sim = _compute_similarity(
                old_s['title'].lower(), new_s['title'].lower()
            )
            content_sim = _compute_similarity(old_s['content'], new_s['content'])
            combined_sim = 0.4 * title_sim + 0.6 * content_sim
            pairs.append((i, j, combined_sim))

    # Sort by similarity (highest first) for greedy matching
    pairs.sort(key=lambda x: x[2], reverse=True)

    # Greedy assignment: best matches first
    for i, j, sim in pairs:
        if i in matched_old or j in matched_new:
            continue
        if sim < similarity_threshold:
            continue

        matched_old.add(i)
        matched_new.add(j)

        old_s = old_sections[i]
        new_s = new_sections[j]

        if old_s['content'] == new_s['content']:
            changes.append({
                'type': 'Unchanged',
                'section': new_s['title'] or old_s['title'],
                'old_text': old_s['content'],
                'new_text': new_s['content'],
            })
        else:
            changes.append({
                'type': 'Modified',
                'section': new_s['title'] or old_s['title'],
                'old_text': old_s['content'],
                'new_text': new_s['content'],
            })

    # Unmatched old sections → Removed
    for i in range(len(old_sections)):
        if i not in matched_old:
            changes.append({
                'type': 'Removed',
                'section': old_sections[i]['title'],
                'old_text': old_sections[i]['content'],
                'new_text': '',
            })

    # Unmatched new sections → Added
    for j in range(len(new_sections)):
        if j not in matched_new:
            changes.append({
                'type': 'Added',
                'section': new_sections[j]['title'],
                'old_text': '',
                'new_text': new_sections[j]['content'],
            })

    # Sort: Modified first, then Added, then Removed, then Unchanged
    type_order = {'Modified': 0, 'Added': 1, 'Removed': 2, 'Unchanged': 3}
    changes.sort(key=lambda c: type_order.get(c['type'], 99))

    return changes


# ─── Main Comparison Function ─────────────────────────────────────────────────────


def compare_documents(old_text: str, new_text: str) -> dict:
    """
    Compare two labour law document texts and identify changes.

    Three-stage comparison:
      1. Split documents into logical sections
      2. Normalize text for consistent comparison
      3. Use difflib.SequenceMatcher to detect and categorize changes

    Args:
        old_text: Full text content of the old/original labour law document.
        new_text: Full text content of the new/amended labour law document.

    Returns:
        Dictionary with comparison results:
        {
            "summary": {
                "added": int,
                "removed": int,
                "modified": int,
                "unchanged": int
            },
            "changes": [
                {
                    "type": "Added" | "Removed" | "Modified" | "Unchanged",
                    "section": str,
                    "old_text": str,
                    "new_text": str
                }
            ],
            "error": str | None
        }
    """
    # ── Handle edge cases ────────────────────────────────────────────────────

    # Both documents empty
    if (not old_text or not old_text.strip()) and (not new_text or not new_text.strip()):
        return {
            "summary": {"added": 0, "removed": 0, "modified": 0, "unchanged": 0},
            "changes": [],
            "error": "Both documents are empty. No comparison possible.",
        }

    # Old document empty — everything in new is Added
    if not old_text or not old_text.strip():
        new_sections = split_into_sections(new_text)
        changes = [
            {
                "type": "Added",
                "section": s['title'],
                "old_text": "",
                "new_text": s['content'],
            }
            for s in new_sections
        ]
        return {
            "summary": {"added": len(changes), "removed": 0, "modified": 0, "unchanged": 0},
            "changes": changes,
            "error": None,
        }

    # New document empty — everything in old is Removed
    if not new_text or not new_text.strip():
        old_sections = split_into_sections(old_text)
        changes = [
            {
                "type": "Removed",
                "section": s['title'],
                "old_text": s['content'],
                "new_text": "",
            }
            for s in old_sections
        ]
        return {
            "summary": {"added": 0, "removed": len(changes), "modified": 0, "unchanged": 0},
            "changes": changes,
            "error": None,
        }

    # ── Stage 1: Split into sections ─────────────────────────────────────────
    old_sections = split_into_sections(old_text)
    new_sections = split_into_sections(new_text)

    # ── Stage 2: Normalize text ──────────────────────────────────────────────
    for s in old_sections:
        s['content'] = normalize_text(s['content'])
        s['title'] = normalize_text(s['title'])
    for s in new_sections:
        s['content'] = normalize_text(s['content'])
        s['title'] = normalize_text(s['title'])

    # ── Stage 3: Match sections and classify changes ─────────────────────────
    changes = _match_and_classify(old_sections, new_sections)

    # ── Build summary ────────────────────────────────────────────────────────
    summary = {
        "added": sum(1 for c in changes if c['type'] == 'Added'),
        "removed": sum(1 for c in changes if c['type'] == 'Removed'),
        "modified": sum(1 for c in changes if c['type'] == 'Modified'),
        "unchanged": sum(1 for c in changes if c['type'] == 'Unchanged'),
    }

    return {
        "summary": summary,
        "changes": changes,
        "error": None,
    }


def categorize_change(old_clause: str, new_clause: str) -> str:
    """
    Categorize the type of change between two clauses.

    Args:
        old_clause: Text of the original clause.
        new_clause: Text of the amended clause.

    Returns:
        One of: "Added", "Removed", "Modified", "Unchanged".
    """
    if not old_clause and new_clause:
        return "Added"
    if old_clause and not new_clause:
        return "Removed"
    if old_clause == new_clause:
        return "Unchanged"
    return "Modified"


# ─── CLI Interface ────────────────────────────────────────────────────────────────
# When called from command line, compare two documents via file paths or stdin.
#
# Usage:
#   python3 utils/comparer.py --old-file <path> --new-file <path>
#   echo '{"old_text":"...","new_text":"..."}' | python3 utils/comparer.py --stdin
#
# Output: JSON object written to stdout

if __name__ == "__main__":
    parser = __import__('argparse').ArgumentParser(
        description="Compare two labour law documents and detect changes"
    )
    parser.add_argument('--old-file', help="Path to file containing old document text")
    parser.add_argument('--new-file', help="Path to file containing new document text")
    parser.add_argument(
        '--stdin',
        action='store_true',
        help="Read JSON from stdin with old_text and new_text keys",
    )

    args = parser.parse_args()
    old_text = ""
    new_text = ""

    if args.stdin:
        # Read JSON from stdin
        try:
            input_data = json.loads(sys.stdin.read())
            old_text = input_data.get('old_text', '')
            new_text = input_data.get('new_text', '')
        except json.JSONDecodeError as e:
            print(json.dumps({"error": f"Invalid JSON on stdin: {str(e)}"}))
            sys.exit(1)
    else:
        # Read from files
        if args.old_file:
            try:
                with open(args.old_file, 'r', encoding='utf-8') as f:
                    old_text = f.read()
            except Exception as e:
                print(json.dumps({"error": f"Failed to read old file: {str(e)}"}))
                sys.exit(1)

        if args.new_file:
            try:
                with open(args.new_file, 'r', encoding='utf-8') as f:
                    new_text = f.read()
            except Exception as e:
                print(json.dumps({"error": f"Failed to read new file: {str(e)}"}))
                sys.exit(1)

    if not old_text and not new_text:
        print(json.dumps({
            "error": "No document text provided. Use --old-file/--new-file or --stdin."
        }))
        sys.exit(1)

    result = compare_documents(old_text, new_text)
    print(json.dumps(result))
