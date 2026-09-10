import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Update model_choice options
model_choice_target = """    model_choice = st.selectbox(
        label="model_selector",
        options=[
            "RoBERTa v1 — ChatGPT only",
            "RoBERTa v2 — 5 modele AI",
        ],"""

model_choice_replacement = """    model_choice = st.selectbox(
        label="model_selector",
        options=[
            "RoBERTa v1 — ChatGPT only",
            "RoBERTa v2 — 5 modele AI",
            "Comparare Modele (v1 & v2)",
        ],"""

if model_choice_target in content:
    content = content.replace(model_choice_target, model_choice_replacement, 1)

selected_key_target = '    selected_key = "v1" if "v1" in model_choice else "v2"'
selected_key_replacement = """    if "v1" in model_choice and "v2" not in model_choice:
        selected_key = "v1"
    elif "v2" in model_choice and "v1" not in model_choice:
        selected_key = "v2"
    else:
        selected_key = "compare" """

if selected_key_target in content:
    content = content.replace(selected_key_target, selected_key_replacement, 1)

active_model_target = '    active_model = resources[selected_key]'
active_model_replacement = '    active_model = resources[selected_key] if selected_key != "compare" else None'

if active_model_target in content:
    content = content.replace(active_model_target, active_model_replacement, 1)

compare_sidebar_target = """    else:

        st.markdown(
            \"\"\"
<div style="background:#ffffff;border:1px solid #d1d5db;border-radius:8px;
padding:10px 12px;margin:6px 0;\">
<div style="font-size:0.85rem;color:#4b5563;line-height:1.6;\">
Trained on ChatGPT, Llama, Claude, Gemini, Mistral.<br>
Superior robustness across multiple AI models.
</div>
</div>
\"\"\",
            unsafe_allow_html=True,
        )"""

compare_sidebar_replacement = """    elif selected_key == "v2":

        st.markdown(
            \"\"\"
<div style="background:#ffffff;border:1px solid #d1d5db;border-radius:8px;
padding:10px 12px;margin:6px 0;\">
<div style="font-size:0.85rem;color:#4b5563;line-height:1.6;\">
Trained on ChatGPT, Llama, Claude, Gemini, Mistral.<br>
Superior robustness across multiple AI models.
</div>
</div>
\"\"\",
            unsafe_allow_html=True,
        )
    else:
        st.markdown(
            \"\"\"
<div style="background:#ffffff;border:1px solid #d1d5db;border-radius:8px;
padding:10px 12px;margin:6px 0;\">
<div style="font-size:0.85rem;color:#4b5563;line-height:1.6;\">
Rides both models simultaneously and generates side-by-side reports.
</div>
</div>
\"\"\",
            unsafe_allow_html=True,
        )"""

if compare_sidebar_target in content:
    content = content.replace(compare_sidebar_target, compare_sidebar_replacement, 1)

# 2. Remove Compare tab from UI
tabs_target = '    tab_text, tab_file, tab_guide, tab_metrics, tab_compare = st.tabs(["Write / Paste text", "Upload file", "Model Guide", "Performance Metrics", "Compare Models"])'
tabs_replacement = '    tab_text, tab_file, tab_guide, tab_metrics = st.tabs(["Write / Paste text", "Upload file", "Model Guide", "Performance Metrics"])'

if tabs_target in content:
    content = content.replace(tabs_target, tabs_replacement, 1)

compare_tab_content_regex = r"    with tab_compare:.*?    should_detect = \("
content = re.sub(compare_tab_content_regex, "    should_detect = (", content, flags=re.DOTALL)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Updated part 3: Model selectbox and removed compare tab.")
