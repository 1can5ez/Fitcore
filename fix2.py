import re

with open(r'frontend\fitcore-web\src\pages\manager\CareManagementPage.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

def fix_mojibake(match):
    s = match.group(0)
    try:
        # Try to decode cp1252 to raw bytes, then decode as utf-8
        b = s.encode('cp1252')
        decoded = b.decode('utf-8')
        return decoded
    except Exception as e:
        # If it fails, maybe it contains some characters that are not in cp1252
        return s

# Look for patterns that are typical of utf-8 strings misdecoded as cp1252.
# e.g. "Bá»™", "má»™t", "Ã¡", "Ä‘"
# We match any word that contains characters outside the ASCII range.
fixed_text = re.sub(r'[\w\s]*[^\x00-\x7F]+[\w\s]*', fix_mojibake, text)

# Manually fix specific bullet points that might not be words
fixed_text = fixed_text.replace('â€“', '–').replace('â€¢', '•').replace('â€”', '—').replace('â€˜', '‘').replace('â€™', '’').replace('Ä‘', 'đ')

# Wait, my regex might replace the GOOD strings with mojibake if I'm not careful?
# Let's apply a more targeted fix.
text_lines = text.split('\n')
for i, line in enumerate(text_lines):
    # Only try to fix if it contains some known weird characters like Â, Ã, Ä, Å, Æ, Ç, È, É, Ê, Ë, Ì, Í, Î, Ï, Ð, Ñ, Ò, Ó, Ô, Õ, Ö, ×, Ø, Ù, Ú, Û, Ü, Ý, Þ, ß, à, á, â, ã, ä, å, æ, ç, è, é, ê, ë, ì, í, î, ï, ð, ñ, ò, ó, ô, õ, ö, ÷, ø, ù, ú, û, ü, ý, þ, ÿ
    # actually it's easier to just try fixing individual words.
    
    words = re.findall(r'\S+', line)
    new_words = []
    for w in words:
        try:
            b = w.encode('cp1252')
            w_fixed = b.decode('utf-8')
            new_words.append(w_fixed)
        except:
            new_words.append(w)
            
    text_lines[i] = ' '.join(new_words)

# Actually, replacing all text might mess up spacing. Let's do string replacement on the full text.
replacements = {}
words = re.findall(r'[^\x00-\x7F]+', text)
for w in set(words):
    try:
        replacements[w] = w.encode('cp1252').decode('utf-8')
    except:
        pass

for k, v in replacements.items():
    if k != v and len(k) > 1:
        text = text.replace(k, v)

# Also fix the weird bullet points
text = text.replace('â€¢', '•').replace('â€”', '—').replace('â€“', '–').replace('Ä‘', 'đ').replace('Bá»™', 'Bộ').replace('má»™t', 'một').replace('bá»™', 'bộ')

with open(r'frontend\fitcore-web\src\pages\manager\CareManagementPage.tsx', 'w', encoding='utf-8') as f:
    f.write(text)

print('Done fixing!')
