// Each import belongs to the elements from this draw, including a quick change to another workflow.
export function loadExtras({el,id},reload) {
  const method=el.querySelector("#wfp-method")
  import("/methodedit.js").then(m=>method?.isConnected && m.workflowMethod(method,id,()=>{if(method.isConnected) reload()})).catch(()=>{})
}
