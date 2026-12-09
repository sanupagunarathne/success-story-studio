"""Verify timeout recovery never turns quota/auth failure into creative fallback."""
import importlib.util,json,pathlib,tempfile,unittest,tarfile
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('microvm',pathlib.Path(__file__).parents[1]/'bridge/microvm.py')
worker=importlib.util.module_from_spec(spec);spec.loader.exec_module(worker)
class CompositionContext(unittest.TestCase):
 def test_raw_asr_is_reserved_for_validation_not_composer_context(self):
  with tempfile.TemporaryDirectory()as tmp:
   root=pathlib.Path(tmp);ep=root/'episode';state=root/'state';state.mkdir();ep.mkdir()
   for name in ['brief.json','script.txt','review/expected-media.json','captions/transcript.json','captions/visual-timing.json','visual-direction.md','research/script-agent.json','index.html','motion.js']:
    p=ep/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text('{}')
   with patch.object(worker,'STATE',state),patch.object(worker,'execute'),patch.object(worker,'guest'):
    worker.upload(ep,'/isolated','composition')
    with tarfile.open(state/'episode-input.tar')as archive:names=archive.getnames()
    self.assertIn('script.txt',names);self.assertIn('review/expected-media.json',names);self.assertNotIn('captions/transcript.json',names);self.assertIn('captions/visual-timing.json',names);self.assertIn('visual-direction.md',names);self.assertNotIn('research/script-agent.json',names)
    worker.upload(ep,'/isolated','native-validation')
    with tarfile.open(state/'episode-input.tar')as archive:names=archive.getnames()
    self.assertIn('captions/transcript.json',names);self.assertIn('index.html',names);self.assertIn('motion.js',names)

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
   with patch.object(worker,'upload'),patch.object(worker,'ai',side_effect=agent)as author,patch.object(worker,'validate_composition',side_effect=native_results)as native,patch.object(worker,'composition_files'):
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
 def test_missing_thumbnail_uses_only_the_remaining_standard_correction(self):
  result,authors,checks,limits=self.run_case([self.timeout(),None],[RuntimeError('thumbnail missing'),'{"ok":true}'])
  self.assertEqual(result['status'],'completed');self.assertEqual((authors,checks,limits),(2,2,[300,180]))
 def test_native_completeness_checks_main_and_dedicated_thumbnail(self):
  with patch.object(worker,'native',side_effect=['{"ok":true}',RuntimeError('thumbnail missing')])as native:
   with self.assertRaisesRegex(RuntimeError,'thumbnail missing'):worker.validate_composition('/isolated')
   self.assertEqual(native.call_count,2);self.assertEqual(native.call_args.kwargs['cwd'],'/isolated/thumbnail')


class ScriptCorrectionRecovery(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup);self.ep=pathlib.Path(self.temp.name)
  (self.ep/'research').mkdir();(self.ep/'review').mkdir()
  self.original={'narration':'Valid original narration.','description':'Unsupported mechanism.','claims':[], 'visualDirection':[{'narrationAnchor':'Valid original narration.','depictionType':'conceptual','character':'anonymous stickman'}]}
  for name,data in [('script-agent.json',self.original),('script-review.json',{'supported':False,'issues':['Mechanism not established by source 1.']}),('sources.json',[{'id':1,'text':'Saved primary evidence only.'}])]:
   (self.ep/'research'/name).write_text(json.dumps(data))
  self.authors=[];self.accept=True;self.defer_once=False
 def author(self,ep,remote,name,prompt,seconds):
  if name.startswith('fact-review-correction')and self.defer_once:
   self.defer_once=False;raise worker.QuotaDeferred(2000000000)
  self.authors.append(name);(ep/('review/agent-'+name+'-attempts.json')).write_text('[{"status":"completed"}]')
 def pull(self,remote,local,maximum):
  if remote.endswith('script-agent.json'):data={**self.original,'description':'Valid original narration.'}
  else:data={'supported':self.accept,'issues':[]if self.accept else['Still unsupported.']}
  local.parent.mkdir(parents=True,exist_ok=True);local.write_text(json.dumps(data))
 def invoke(self):
  with patch.object(worker,'upload')as upload,patch.object(worker,'ai',side_effect=self.author),patch.object(worker,'pull_file',side_effect=self.pull):
   result=worker.script_cycle(self.ep,'/isolated');return result,upload.call_args_list
 def test_feedback_correction_and_independent_review_reuse(self):
  result,calls=self.invoke();self.assertEqual(result['status'],'completed');self.assertEqual(result['correctionAttemptsUsed'],1)
  self.assertEqual(self.authors,['script-correction-1','fact-review-correction-1'])
  self.assertEqual(calls[0].args[2],'correction');self.assertEqual(calls[1].args[2],'fact-review');self.assertIn('draft',calls[1].kwargs)
  self.assertEqual(json.loads((self.ep/'research/script-revisions/0/script-agent.json').read_text()),self.original)
  self.assertEqual(json.loads((self.ep/'research/script-agent.json').read_text())['narration'],self.original['narration'])
  self.invoke();self.assertEqual(len(self.authors),2)
 def test_two_failed_corrections_never_trigger_third_call(self):
  self.accept=False
  self.assertEqual(self.invoke()[0]['status'],'script_correction_pending')
  self.assertEqual(self.invoke()[0]['status'],'script_corrections_exhausted')
  self.assertEqual(self.invoke()[0]['status'],'script_corrections_exhausted')
  self.assertEqual(len(self.authors),4);self.assertEqual(worker.correction_count(self.ep),2)
 def test_quota_interruption_preserves_completed_correction(self):
  self.defer_once=True
  with self.assertRaises(worker.QuotaDeferred):self.invoke()
  self.assertEqual(self.invoke()[0]['status'],'completed');self.assertEqual(self.authors.count('script-correction-1'),1)
 def test_auth_failure_is_not_a_factual_correction_retry(self):
  with patch.object(worker,'upload'),patch.object(worker,'ai',side_effect=RuntimeError('AUTHENTICATION_FAILED'))as author:
   with self.assertRaisesRegex(RuntimeError,'AUTHENTICATION_FAILED'):worker.script_cycle(self.ep,'/isolated')
   self.assertEqual(author.call_count,1)

class QuotaAdmission(unittest.TestCase):
 def test_denied_allowance_never_admits_a_call_even_below_percentage_threshold(self):
  data={'mode':'oauth','credits':{'has_credits':False,'balance':'0'},'limits':{'allowed':False,'limit_reached':True,'primary_window':{'used_percent':10},'secondary_window':{'used_percent':20}}}
  with patch.object(worker,'author_network'),patch.object(worker,'guest',return_value=data):
   with self.assertRaisesRegex(RuntimeError,'QUOTA_REVIEW_REQUIRED'):worker.quota()

class VisualDirectionAdmission(unittest.TestCase):
 def test_conceptual_actor_cannot_be_named_researcher(self):
  draft={'narration':'A supported finding.','visualDirection':[{'narrationAnchor':'supported finding','depictionType':'conceptual','character':'Gary Ruvkun'}]}
  with self.assertRaisesRegex(RuntimeError,'ANONYMOUS_CONCEPTUAL_ACTOR_REQUIRED'):worker.validate_visual_direction(draft,[])
  draft['visualDirection'][0]['character']='anonymous stickman'
  worker.validate_visual_direction(draft,[])
 def test_historical_quote_and_narration_anchor_are_required(self):
  draft={'narration':'A supported finding.','visualDirection':[{'narrationAnchor':'supported finding','depictionType':'historical','sourceId':1,'quote':'An exact source passage proving the action.'}]}
  sources=[{'id':1,'text':'An exact source passage proving the action.'}]
  worker.validate_visual_direction(draft,sources)
  draft['visualDirection'][0]['quote']='An invented passage claiming an action.'
  with self.assertRaisesRegex(RuntimeError,'HISTORICAL_ACTION_EVIDENCE_REQUIRED'):worker.validate_visual_direction(draft,sources)
  draft['visualDirection'][0]['narrationAnchor']='Unrelated words'
  with self.assertRaisesRegex(RuntimeError,'VISUAL_ANCHOR_REQUIRED'):worker.validate_visual_direction(draft,sources)

class ScriptTimeoutRecovery(unittest.TestCase):
 def test_only_timeout_can_recover_complete_saved_draft_without_another_call(self):
  with tempfile.TemporaryDirectory()as tmp:
   ep=pathlib.Path(tmp);(ep/'review').mkdir();(ep/'research').mkdir();(ep/'research/sources.json').write_text('[]')
   draft={'narration':' '.join(['word']*170),'title':'Complete title','description':'Complete description','uncertainClaims':[],'claims':[{'sentence':'still needs independent factual review'}],'visualDirection':[{'narrationAnchor':'word','depictionType':'conceptual','character':'anonymous stickman'}]}
   def pull(remote,local,maximum):local.write_text(json.dumps(draft))
   error=RuntimeError('bounded timeout');error.returncode=124
   with patch.object(worker,'ai',side_effect=error)as author,patch.object(worker,'pull_file',side_effect=pull):
    worker.script_author(ep,'/isolated','script','prompt');self.assertEqual(author.call_count,1)
   with patch.object(worker,'ai',side_effect=RuntimeError('AUTHENTICATION_FAILED')),patch.object(worker,'pull_file')as saved:
    with self.assertRaisesRegex(RuntimeError,'AUTHENTICATION_FAILED'):worker.script_author(ep,'/isolated','script','prompt')
    saved.assert_not_called()
   draft['narration']='Incomplete.'
   with patch.object(worker,'ai',side_effect=error),patch.object(worker,'pull_file',side_effect=pull):
    with self.assertRaisesRegex(RuntimeError,'INCOMPLETE_TIMEOUT_DRAFT'):worker.script_author(ep,'/isolated','script','prompt')


class NativeDiagnostics(unittest.TestCase):
 def test_correction_feedback_prioritizes_actual_errors_over_warning_tail(self):
  error=RuntimeError('truncated warning tail');error.stdout=json.dumps({'ok':False,'runtime':{'findings':[{'severity':'error','code':'http_error','message':'404 assets/circuit.svg'},{'severity':'warning','code':'dead_stretch','message':'Long decorative hold'}]}})
  with patch.object(worker,'offline'),patch.object(worker,'guest'),patch.object(worker,'execute',side_effect=error):
   with self.assertRaisesRegex(RuntimeError,'404 assets/circuit.svg')as result:worker.native('/isolated','check',['--json'])
   self.assertNotIn('Long decorative hold',str(result.exception))


class SourcePromotion(unittest.TestCase):
 def test_thumbnail_validation_cache_is_excluded_without_relaxing_promotion(self):
  import contextlib,io,shutil,tarfile
  with tempfile.TemporaryDirectory()as tmp:
   root=pathlib.Path(tmp);remote=root/'native';ep=root/'episode';(remote/'thumbnail/.hyperframes').mkdir(parents=True);ep.mkdir()
   (remote/'index.html').write_text('native source');(remote/'thumbnail/index.html').write_text('thumbnail source');(remote/'thumbnail/.hyperframes/cache.json').write_text('{}')
   def guest(code):
    with contextlib.redirect_stdout(io.StringIO()):exec(code,{})
   def pull(source,target,maximum):target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,target)
   with patch.object(worker,'guest',side_effect=guest),patch.object(worker,'pull_file',side_effect=pull):worker.composition_files(ep,str(remote))
   self.assertTrue((ep/'thumbnail/index.html').exists());self.assertFalse((ep/'thumbnail/.hyperframes').exists())
   with tarfile.open(ep/'review/source-package.tar')as t:self.assertFalse(any('.hyperframes'in m.name for m in t.getmembers()))


class CaptionReadability(unittest.TestCase):
 def test_reading_failures_block_but_editor_structure_recommendations_do_not(self):
  hint={'selector':'#sss-caption-0','severity':'warning','code':'nested_structure_needs_subcomposition'}
  unread={'selector':'#sss-caption-0 > span','severity':'warning','code':'line_unread','message':'Reading hold too short'}
  self.assertEqual(worker.caption_readability_errors({'lint':{'findings':[hint]},'craft':{'findings':[unread]}}),[unread])


class RenderRevisionCache(unittest.TestCase):
 def test_changed_approved_source_uses_a_different_output_cache(self):
  with tempfile.TemporaryDirectory()as tmp:
   ep=pathlib.Path(tmp);(ep/'review').mkdir();(ep/'review/expected-media.json').write_text('{"width":1080,"height":1920,"frameCount":2066}')
   outputs=[]
   def native(remote,command,args,seconds):outputs.append(args[args.index('--output')+1]);return ''
   with patch.object(worker,'guest',return_value={'exists':False}),patch.object(worker,'native',side_effect=native),patch.object(worker,'pull_file'):
    for value in ['original source','caption corrected source']:
     (ep/'review/approved-inputs.json').write_text(value);worker.stage('render',ep,'/isolated')
   self.assertNotEqual(outputs[0],outputs[1]);self.assertTrue(all('/episode-'in p for p in outputs))



class VisualFacts(unittest.TestCase):
 def test_visual_rejection_stops_and_accepted_version_reuses_receipt(self):
  with tempfile.TemporaryDirectory()as tmp:
   ep=pathlib.Path(tmp);(ep/'review').mkdir();(ep/'review/visual-claims.json').write_text('{"inputHash":"abc","mainText":"Claim"}')
   report=ep/'review/visual-factual-review.json'
   report.write_text('{"inputHash":"abc","supported":false,"issues":["Unsupported number"]}')
   with patch.object(worker,'ai')as author:
    with self.assertRaisesRegex(RuntimeError,'VISUAL_FACT_REVIEW_REQUIRED'):worker.stage('visual-review',ep,'/isolated-critic')
    author.assert_not_called()
   report.write_text('{"inputHash":"abc","supported":true,"issues":[]}')
   with patch.object(worker,'ai')as author:
    self.assertTrue(worker.stage('visual-review',ep,'/isolated-critic')['cached']);author.assert_not_called()

class CreativeReview(unittest.TestCase):
 def test_creative_rejection_does_not_become_fact_failure_or_trigger_another_call(self):
  with tempfile.TemporaryDirectory()as tmp:
   ep=pathlib.Path(tmp);(ep/'review').mkdir()
   (ep/'review/visual-claims.json').write_text('{"inputHash":"abc"}')
   (ep/'review/visual-factual-review.json').write_text(json.dumps({'inputHash':'abc','supported':True,'issues':[],'creativeReview':{'passed':False,'issues':['Decorative stationary character']}}))
   with patch.object(worker,'ai')as author:
    with self.assertRaisesRegex(RuntimeError,'VISUAL_CREATIVE_REVIEW_REQUIRED'):worker.stage('visual-review',ep,'/isolated')
    author.assert_not_called()
   (ep/'review/visual-claims.json').write_text('{"inputHash":"abc","creativePolicy":"character-driven-v1"}')
   (ep/'review/visual-factual-review.json').write_text('{"inputHash":"abc","supported":true,"issues":[]}')
   with patch.object(worker,'ai')as author:
    with self.assertRaisesRegex(RuntimeError,'VISUAL_CREATIVE_REVIEW_REQUIRED'):worker.stage('visual-review',ep,'/isolated')
    author.assert_not_called()

if __name__=='__main__':unittest.main()
