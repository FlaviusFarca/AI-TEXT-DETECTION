import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

target_tabs = '    tab_text, tab_file, tab_guide, tab_metrics = st.tabs(["Write / Paste text", "Upload file", "Model Guide", "Performance Metrics"])'
new_tabs = '    tab_text, tab_file, tab_guide, tab_metrics, tab_compare = st.tabs(["Write / Paste text", "Upload file", "Model Guide", "Performance Metrics", "Compare Models"])'

if target_tabs in content:
    content = content.replace(target_tabs, new_tabs, 1)

target_anchor = "    should_detect = ("

compare_content = """    with tab_compare:
        st.markdown("### ⚖️ Model Comparison")
        st.write("Run both RoBERTa v1 and v2 on the same text to see the difference.")
        compare_btn = st.button("Run Comparison", type="primary", key="compare_btn")
        
        if compare_btn:
            if not active_text.strip():
                st.warning("Please enter some text in the first tab to compare.", icon="⚠️")
            else:
                with st.spinner("Running both models..."):
                    from compare_logic import run_model_comparison
                    # We will implement run_model_comparison to avoid duplicating logic here.
                    v1_res, v2_res = run_model_comparison(active_text, resources)
                    
                    c1, c2 = st.columns(2)
                    with c1:
                        st.markdown("#### RoBERTa v1 (ChatGPT only)")
                        st.metric("AI Probability", f"{v1_res['prob_ai']:.1f}%")
                        st.metric("Human Score", f"{v1_res['prob_human']:.1f}%")
                    with c2:
                        st.markdown("#### RoBERTa v2 (Multi-model)")
                        st.metric("AI Probability", f"{v2_res['prob_ai']:.1f}%")
                        st.metric("Human Score", f"{v2_res['prob_human']:.1f}%")

    should_detect = ("""

if target_anchor in content:
    content = content.replace(target_anchor, compare_content, 1)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Compare tab implemented.")
