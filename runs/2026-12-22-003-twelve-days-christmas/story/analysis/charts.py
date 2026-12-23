import os, pandas as pd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
os.makedirs("story/charts", exist_ok=True)
d = pd.read_csv("data/twelve-days-christmas.csv")
v = d.iloc[:, 2]; day = d.Day
names = d["Gift Received"].tolist()
tot = v * (13 - day)
bill = [v[day <= n].sum() for n in range(1, 13)]
run = pd.Series(bill).cumsum().tolist()

def svg(name, title, sub, body, w=900, h=560):
    open(f"story/charts/{name}.svg", "w", encoding="utf-8").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" font-family="Arial">'
        f'<rect width="{w}" height="{h}" fill="#fff"/><text x="20" y="30" font-size="20" font-weight="bold">{title}</text>'
        f'<text x="20" y="52" font-size="13" fill="#444">{sub}</text>{body}</svg>')

def text(x, y, s, size=13, anchor="start", col="#111"):
    return f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{col}">{s}</text>'

def rect(x, y, w, h, col="#1f6f5c"):
    return f'<rect x="{x}" y="{y}" width="{max(w,0):.1f}" height="{h}" fill="{col}"/>'

# 1 two rankings side by side
b = text(230, 80, "One of each (USD)", 14) + text(600, 80, "Every repeat (USD)", 14)
for i, n in enumerate(names):
    y = 92 + i * 36
    hi = "#b3261e" if n.startswith(("Seven", "Ten")) else "#1f6f5c"
    b += text(220, y + 18, n, 12, "end")
    b += rect(230, y, v[i] / 17000 * 250, 24, hi) + text(234 + v[i] / 17000 * 250, y + 17, f"{v[i]:,.0f}", 12)
    b += rect(600, y, tot[i] / 80325 * 220, 24, hi) + text(604 + tot[i] / 80325 * 220, y + 17, f"{tot[i]:,.0f}", 12)
svg("once_vs_repeats", "Lords top one of each. Swans top the whole song.", "Price by gift, US dollars. Each side has its own scale.", b)

def cols(name, title, sub, vals, labels, hi):
    b = ""; m = max(vals)
    for i, x in enumerate(vals):
        h = x / m * 380; X = 50 + i * 68
        b += rect(X, 500 - h, 52, h, "#b3261e" if i + 1 in hi else "#1f6f5c")
        b += text(X + 26, 494 - h, f"{x:,.0f}", 12, "middle") + text(X + 26, 520, i + 1, 13, "middle")
    b += text(450, 545, labels, 13, "middle")
    svg(name, title, sub, b)

cols("daily_bill", "Day 7 costs more than days 1 to 6 put together", "US dollars for the gifts that arrive on each day (every gift so far)", bill, "Day of Christmas", {7})
cols("running_bill", "Most of the money goes in the last three days", "Running total, US dollars", run, "Day of Christmas", {10, 11, 12})
cols("items_times", "Geese and swans: the most items", "Items received of each gift over the twelve days", (day * (13 - day)).tolist(), "Day the gift starts", {6, 7})

per = (v / day).tolist()
b = ""
for i, n in enumerate(names):
    y = 75 + i * 38
    lab = "partridge and tree" if i == 0 else n.split(" ", 1)[1]
    b += text(220, y + 18, lab, 13, "end") + rect(230, y, per[i] / 1912.5 * 560, 26) + text(236 + per[i] / 1912.5 * 560, y + 18, f"{per[i]:,.2f}", 12)
svg("per_item", "One swan against one maid", "Set price divided by the number in the set, US dollars", b)
