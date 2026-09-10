import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

function_def = """def render_result(
    prob_ai_pct: float, prob_human_pct: float, model_name: str, num_chunks: int = 1
):"""

new_function = """def render_evolution_chart(result_dict):
    all_segments = result_dict.get("all_segments", [])
    if not all_segments or len(all_segments) <= 1:
        return
    
    st.markdown('<p style="font-weight:600; font-size: 1.1rem; margin-top: 10px;">📈 Fragment Evolution Chart</p>', unsafe_allow_html=True)
    
    chart_data = pd.DataFrame(
        {"AI Probability (%)": [seg["ai_prob"] for seg in all_segments]},
        index=[f"Chunk {i+1}" for i in range(len(all_segments))]
    )
    
    st.line_chart(chart_data)

def render_result(
    prob_ai_pct: float, prob_human_pct: float, model_name: str, num_chunks: int = 1
):"""

if function_def in content:
    content = content.replace(function_def, new_function, 1)

target_call_1 = "        render_result(prob_ai_pct, prob_human_pct, model_choice, num_chunks)"
replacement_call_1 = """        render_result(prob_ai_pct, prob_human_pct, model_choice, num_chunks)
        render_evolution_chart(result_dict)"""

if target_call_1 in content:
    content = content.replace(target_call_1, replacement_call_1, 1)

target_call_2 = '        render_result(r["prob_ai"], r["prob_human"], r["model"], r.get("num_chunks", 1))'
replacement_call_2 = """        render_result(r["prob_ai"], r["prob_human"], r["model"], r.get("num_chunks", 1))
        render_evolution_chart(r)"""

if target_call_2 in content:
    content = content.replace(target_call_2, replacement_call_2, 1)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Evolution chart implemented.")
