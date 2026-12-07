"""Verify timeout recovery never turns quota/auth failure into creative fallback."""
import importlib.util,json,pathlib,tempfile,unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('microvm',pathlib.Path(__file__).parents[1]/'bridge/microvm.py')
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
class CompositionRecovery(unittest.TestCase):
 def run_case(self,agent_errors,native_results):
  with tempfile.TemporaryDirectory()as tmp:
   ep=pathlib.Path(tmp);(ep/'review').mkdir();(ep/'composition-instructions.md').write_text('Retain trusted input.')
   calls=[]
   def agent(*args):
    calls.append(args[4]);history=[{'status':'failed'}for unused in calls]
    (ep/'review/agent-composition-attempts.json').write_text(json.dumps(history))
    error=agent_errors[len(calls)-1]
    if error:raise error
   with patch.object(worker,'upload'),patch.object(worker,'ai',side_effect=agent)as author,patch.object(worker,'native',side_effect=native_results)as native,patch.object(worker,'composition_files'):
    try:result=worker.stage('composition',ep,'/isolated')
    except Exception as error:result=error
    return result,author.call_count,native.call_count,calls
 def timeout(self):
  error=RuntimeError('bounded guest timeout');error.returncode=124;return error
 def test_timeout_with_valid_files_needs_no_correction(self):
  result,authors,checks,limits=self.run_case([self.timeout()],['{"ok":true}'])
  self.assertEqual(result['status'],'completed');self.assertEqual((authors,checks,limits),(1,1,[300]))
 def test_two_timeouts_can_preserve_valid_final_artifact(self):
  result,authors,checks,limits=self.run_case([self.timeout(),self.timeout()],[RuntimeError('missing motion.js'),'{"ok":true}'])
  self.assertEqual(result['status'],'completed');self.assertEqual((authors,checks,limits),(2,2,[300,180]))
 def test_quota_failure_stops_before_native_execution(self):
  result,authors,checks,limits=self.run_case([RuntimeError('ORDINARY_ALLOWANCE_REQUIRED_NO_PAID_FALLBACK')],[])
  self.assertIsInstance(result,RuntimeError);self.assertEqual((authors,checks),(1,0))
if __name__=='__main__':unittest.main()
