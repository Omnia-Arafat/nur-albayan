/* nur-bayan: Nur al-Bayan cards drawn as the book prints them. Built by scripts/build_package.py; do not edit. */
;
var createHarfBuzz=(()=>{var _scriptName=typeof document!="undefined"?document.currentScript?.src:undefined;return async function(moduleArg={}){var moduleRtn;var Module=moduleArg;var ENVIRONMENT_IS_WEB=typeof window=="object";var ENVIRONMENT_IS_WORKER=typeof WorkerGlobalScope!="undefined";var ENVIRONMENT_IS_NODE=typeof process=="object"&&process.versions?.node&&process.type!="renderer";var arguments_=[];var thisProgram="./this.program";var quit_=(status,toThrow)=>{throw toThrow};if(typeof __filename!="undefined"){_scriptName=__filename}else if(ENVIRONMENT_IS_WORKER){_scriptName=self.location.href}var scriptDirectory="";function locateFile(path){if(Module["locateFile"]){return Module["locateFile"](path,scriptDirectory)}return scriptDirectory+path}var readAsync,readBinary;if(ENVIRONMENT_IS_NODE){var fs=require("fs");scriptDirectory=__dirname+"/";readBinary=filename=>{filename=isFileURI(filename)?new URL(filename):filename;var ret=fs.readFileSync(filename);return ret};readAsync=async(filename,binary=true)=>{filename=isFileURI(filename)?new URL(filename):filename;var ret=fs.readFileSync(filename,binary?undefined:"utf8");return ret};if(process.argv.length>1){thisProgram=process.argv[1].replace(/\\/g,"/")}arguments_=process.argv.slice(2);quit_=(status,toThrow)=>{process.exitCode=status;throw toThrow}}else if(ENVIRONMENT_IS_WEB||ENVIRONMENT_IS_WORKER){try{scriptDirectory=new URL(".",_scriptName).href}catch{}{if(ENVIRONMENT_IS_WORKER){readBinary=url=>{var xhr=new XMLHttpRequest;xhr.open("GET",url,false);xhr.responseType="arraybuffer";xhr.send(null);return new Uint8Array(xhr.response)}}readAsync=async url=>{if(isFileURI(url)){return new Promise((resolve,reject)=>{var xhr=new XMLHttpRequest;xhr.open("GET",url,true);xhr.responseType="arraybuffer";xhr.onload=()=>{if(xhr.status==200||xhr.status==0&&xhr.response){resolve(xhr.response);return}reject(xhr.status)};xhr.onerror=reject;xhr.send(null)})}var response=await fetch(url,{credentials:"same-origin"});if(response.ok){return response.arrayBuffer()}throw new Error(response.status+" : "+response.url)}}}else{}var out=console.log.bind(console);var err=console.error.bind(console);var wasmBinary;var ABORT=false;var EXITSTATUS;var isFileURI=filename=>filename.startsWith("file://");var readyPromiseResolve,readyPromiseReject;var wasmMemory;var HEAP8,HEAPU8,HEAP16,HEAPU16,HEAP32,HEAPU32,HEAPF32,HEAPF64;var HEAP64,HEAPU64;var runtimeInitialized=false;function updateMemoryViews(){var b=wasmMemory.buffer;Module["HEAP8"]=HEAP8=new Int8Array(b);HEAP16=new Int16Array(b);Module["HEAPU8"]=HEAPU8=new Uint8Array(b);Module["HEAPU16"]=HEAPU16=new Uint16Array(b);Module["HEAP32"]=HEAP32=new Int32Array(b);Module["HEAPU32"]=HEAPU32=new Uint32Array(b);Module["HEAPF32"]=HEAPF32=new Float32Array(b);HEAPF64=new Float64Array(b);HEAP64=new BigInt64Array(b);HEAPU64=new BigUint64Array(b)}function preRun(){if(Module["preRun"]){if(typeof Module["preRun"]=="function")Module["preRun"]=[Module["preRun"]];while(Module["preRun"].length){addOnPreRun(Module["preRun"].shift())}}callRuntimeCallbacks(onPreRuns)}function initRuntime(){runtimeInitialized=true;wasmExports["__wasm_call_ctors"]()}function postRun(){if(Module["postRun"]){if(typeof Module["postRun"]=="function")Module["postRun"]=[Module["postRun"]];while(Module["postRun"].length){addOnPostRun(Module["postRun"].shift())}}callRuntimeCallbacks(onPostRuns)}var runDependencies=0;var dependenciesFulfilled=null;function addRunDependency(id){runDependencies++;Module["monitorRunDependencies"]?.(runDependencies)}function removeRunDependency(id){runDependencies--;Module["monitorRunDependencies"]?.(runDependencies);if(runDependencies==0){if(dependenciesFulfilled){var callback=dependenciesFulfilled;dependenciesFulfilled=null;callback()}}}function abort(what){Module["onAbort"]?.(what);what="Aborted("+what+")";err(what);ABORT=true;what+=". Build with -sASSERTIONS for more info.";var e=new WebAssembly.RuntimeError(what);readyPromiseReject?.(e);throw e}var wasmBinaryFile;function findWasmBinary(){return locateFile("hb.wasm")}function getBinarySync(file){if(file==wasmBinaryFile&&wasmBinary){return new Uint8Array(wasmBinary)}if(readBinary){return readBinary(file)}throw"both async and sync fetching of the wasm failed"}async function getWasmBinary(binaryFile){if(!wasmBinary){try{var response=await readAsync(binaryFile);return new Uint8Array(response)}catch{}}return getBinarySync(binaryFile)}async function instantiateArrayBuffer(binaryFile,imports){try{var binary=await getWasmBinary(binaryFile);var instance=await WebAssembly.instantiate(binary,imports);return instance}catch(reason){err(`failed to asynchronously prepare wasm: ${reason}`);abort(reason)}}async function instantiateAsync(binary,binaryFile,imports){if(!binary&&!isFileURI(binaryFile)&&!ENVIRONMENT_IS_NODE){try{var response=fetch(binaryFile,{credentials:"same-origin"});var instantiationResult=await WebAssembly.instantiateStreaming(response,imports);return instantiationResult}catch(reason){err(`wasm streaming compile failed: ${reason}`);err("falling back to ArrayBuffer instantiation")}}return instantiateArrayBuffer(binaryFile,imports)}function getWasmImports(){return{env:wasmImports,wasi_snapshot_preview1:wasmImports}}async function createWasm(){function receiveInstance(instance,module){wasmExports=instance.exports;Module["wasmExports"]=wasmExports;wasmMemory=wasmExports["memory"];updateMemoryViews();wasmTable=wasmExports["__indirect_function_table"];assignWasmExports(wasmExports);removeRunDependency("wasm-instantiate");return wasmExports}addRunDependency("wasm-instantiate");function receiveInstantiationResult(result){return receiveInstance(result["instance"])}var info=getWasmImports();if(Module["instantiateWasm"]){return new Promise((resolve,reject)=>{Module["instantiateWasm"](info,(mod,inst)=>{resolve(receiveInstance(mod,inst))})})}wasmBinaryFile??=findWasmBinary();var result=await instantiateAsync(wasmBinary,wasmBinaryFile,info);var exports=receiveInstantiationResult(result);return exports}class ExitStatus{name="ExitStatus";constructor(status){this.message=`Program terminated with exit(${status})`;this.status=status}}var callRuntimeCallbacks=callbacks=>{while(callbacks.length>0){callbacks.shift()(Module)}};var onPostRuns=[];var addOnPostRun=cb=>onPostRuns.push(cb);var onPreRuns=[];var addOnPreRun=cb=>onPreRuns.push(cb);var noExitRuntime=true;var stackRestore=val=>__emscripten_stack_restore(val);var stackSave=()=>_emscripten_stack_get_current();var __abort_js=()=>abort("");var runtimeKeepaliveCounter=0;var __emscripten_runtime_keepalive_clear=()=>{noExitRuntime=false;runtimeKeepaliveCounter=0};var timers={};var handleException=e=>{if(e instanceof ExitStatus||e=="unwind"){return EXITSTATUS}quit_(1,e)};var keepRuntimeAlive=()=>noExitRuntime||runtimeKeepaliveCounter>0;var _proc_exit=code=>{EXITSTATUS=code;if(!keepRuntimeAlive()){Module["onExit"]?.(code);ABORT=true}quit_(code,new ExitStatus(code))};var exitJS=(status,implicit)=>{EXITSTATUS=status;_proc_exit(status)};var _exit=exitJS;var maybeExit=()=>{if(!keepRuntimeAlive()){try{_exit(EXITSTATUS)}catch(e){handleException(e)}}};var callUserCallback=func=>{if(ABORT){return}try{func();maybeExit()}catch(e){handleException(e)}};var _emscripten_get_now=()=>performance.now();var __setitimer_js=(which,timeout_ms)=>{if(timers[which]){clearTimeout(timers[which].id);delete timers[which]}if(!timeout_ms)return 0;var id=setTimeout(()=>{delete timers[which];callUserCallback(()=>__emscripten_timeout(which,_emscripten_get_now()))},timeout_ms);timers[which]={id,timeout_ms};return 0};var getHeapMax=()=>2147483648;var alignMemory=(size,alignment)=>Math.ceil(size/alignment)*alignment;var growMemory=size=>{var oldHeapSize=wasmMemory.buffer.byteLength;var pages=(size-oldHeapSize+65535)/65536|0;try{wasmMemory.grow(pages);updateMemoryViews();return 1}catch(e){}};var _emscripten_resize_heap=requestedSize=>{var oldSize=HEAPU8.length;requestedSize>>>=0;var maxHeapSize=getHeapMax();if(requestedSize>maxHeapSize){return false}for(var cutDown=1;cutDown<=4;cutDown*=2){var overGrownHeapSize=oldSize*(1+.2/cutDown);overGrownHeapSize=Math.min(overGrownHeapSize,requestedSize+100663296);var newSize=Math.min(maxHeapSize,alignMemory(Math.max(requestedSize,overGrownHeapSize),65536));var replacement=growMemory(newSize);if(replacement){return true}}return false};var uleb128EncodeWithLen=arr=>{const n=arr.length;return[n%128|128,n>>7,...arr]};var wasmTypeCodes={i:127,p:127,j:126,f:125,d:124,e:111};var generateTypePack=types=>uleb128EncodeWithLen(Array.from(types,type=>{var code=wasmTypeCodes[type];return code}));var convertJsFunctionToWasm=(func,sig)=>{var bytes=Uint8Array.of(0,97,115,109,1,0,0,0,1,...uleb128EncodeWithLen([1,96,...generateTypePack(sig.slice(1)),...generateTypePack(sig[0]==="v"?"":sig[0])]),2,7,1,1,101,1,102,0,0,7,5,1,1,102,0,0);var module=new WebAssembly.Module(bytes);var instance=new WebAssembly.Instance(module,{e:{f:func}});var wrappedFunc=instance.exports["f"];return wrappedFunc};var wasmTable;var getWasmTableEntry=funcPtr=>wasmTable.get(funcPtr);var updateTableMap=(offset,count)=>{if(functionsInTableMap){for(var i=offset;i<offset+count;i++){var item=getWasmTableEntry(i);if(item){functionsInTableMap.set(item,i)}}}};var functionsInTableMap;var getFunctionAddress=func=>{if(!functionsInTableMap){functionsInTableMap=new WeakMap;updateTableMap(0,wasmTable.length)}return functionsInTableMap.get(func)||0};var freeTableIndexes=[];var getEmptyTableSlot=()=>{if(freeTableIndexes.length){return freeTableIndexes.pop()}return wasmTable["grow"](1)};var setWasmTableEntry=(idx,func)=>wasmTable.set(idx,func);var addFunction=(func,sig)=>{var rtn=getFunctionAddress(func);if(rtn){return rtn}var ret=getEmptyTableSlot();try{setWasmTableEntry(ret,func)}catch(err){if(!(err instanceof TypeError)){throw err}var wrapped=convertJsFunctionToWasm(func,sig);setWasmTableEntry(ret,wrapped)}functionsInTableMap.set(func,ret);return ret};var removeFunction=index=>{functionsInTableMap.delete(getWasmTableEntry(index));setWasmTableEntry(index,null);freeTableIndexes.push(index)};var stackAlloc=sz=>__emscripten_stack_alloc(sz);{if(Module["noExitRuntime"])noExitRuntime=Module["noExitRuntime"];if(Module["print"])out=Module["print"];if(Module["printErr"])err=Module["printErr"];if(Module["wasmBinary"])wasmBinary=Module["wasmBinary"];if(Module["arguments"])arguments_=Module["arguments"];if(Module["thisProgram"])thisProgram=Module["thisProgram"]}Module["wasmExports"]=wasmExports;Module["stackSave"]=stackSave;Module["stackRestore"]=stackRestore;Module["stackAlloc"]=stackAlloc;Module["addFunction"]=addFunction;Module["removeFunction"]=removeFunction;var _hb_blob_create,_hb_blob_destroy,_hb_blob_get_length,_hb_blob_get_data,_hb_buffer_serialize,_hb_buffer_create,_hb_buffer_reset,_hb_buffer_reference,_hb_buffer_destroy,_hb_buffer_get_content_type,_hb_buffer_set_direction,_hb_buffer_set_script,_hb_buffer_set_language,_hb_buffer_set_flags,_hb_buffer_set_cluster_level,_hb_buffer_clear_contents,_hb_buffer_get_length,_hb_buffer_get_glyph_infos,_hb_buffer_get_glyph_positions,_hb_glyph_info_get_glyph_flags,_hb_buffer_guess_segment_properties,_hb_buffer_add_utf8,_hb_buffer_add_utf16,_hb_buffer_add_codepoints,_hb_buffer_set_message_func,_hb_language_from_string,_hb_language_to_string,_hb_script_from_string,_hb_version,_hb_version_string,_hb_feature_from_string,_malloc,_free,_hb_draw_funcs_set_move_to_func,_hb_draw_funcs_set_line_to_func,_hb_draw_funcs_set_quadratic_to_func,_hb_draw_funcs_set_cubic_to_func,_hb_draw_funcs_set_close_path_func,_hb_draw_funcs_create,_hb_draw_funcs_destroy,_hb_face_create,_hb_face_destroy,_hb_face_reference_table,_hb_face_get_upem,_hb_face_collect_unicodes,_hb_font_funcs_create,_hb_font_funcs_destroy,_hb_font_funcs_set_font_h_extents_func,_hb_font_funcs_set_font_v_extents_func,_hb_font_funcs_set_nominal_glyph_func,_hb_font_funcs_set_nominal_glyphs_func,_hb_font_funcs_set_variation_glyph_func,_hb_font_funcs_set_glyph_h_advance_func,_hb_font_funcs_set_glyph_v_advance_func,_hb_font_funcs_set_glyph_h_advances_func,_hb_font_funcs_set_glyph_v_advances_func,_hb_font_funcs_set_glyph_h_origin_func,_hb_font_funcs_set_glyph_v_origin_func,_hb_font_funcs_set_glyph_h_kerning_func,_hb_font_funcs_set_glyph_extents_func,_hb_font_funcs_set_glyph_name_func,_hb_font_funcs_set_glyph_from_name_func,_hb_font_get_h_extents,_hb_font_get_v_extents,_hb_font_get_glyph_h_advance,_hb_font_get_glyph_v_advance,_hb_font_get_glyph_h_origin,_hb_font_get_glyph_v_origin,_hb_font_get_glyph_extents,_hb_font_get_glyph_from_name,_hb_font_draw_glyph,_hb_font_glyph_to_string,_hb_font_create,_hb_font_set_variations,_hb_font_create_sub_font,_hb_font_reference,_hb_font_destroy,_hb_font_set_funcs,_hb_font_set_scale,_hb_ot_layout_get_glyph_class,_hb_ot_layout_table_get_script_tags,_hb_ot_layout_table_get_feature_tags,_hb_ot_layout_script_get_language_tags,_hb_ot_layout_language_get_feature_tags,_hb_ot_layout_feature_get_name_ids,_hb_ot_name_list_names,_hb_ot_name_get_utf16,_hb_set_create,_hb_set_destroy,_hb_ot_tag_to_script,_hb_ot_tag_to_language,_hb_ot_var_get_axis_infos,_hb_set_get_population,_hb_set_next_many,_hb_shape,__emscripten_timeout,__emscripten_stack_restore,__emscripten_stack_alloc,_emscripten_stack_get_current;function assignWasmExports(wasmExports){Module["_hb_blob_create"]=_hb_blob_create=wasmExports["hb_blob_create"];Module["_hb_blob_destroy"]=_hb_blob_destroy=wasmExports["hb_blob_destroy"];Module["_hb_blob_get_length"]=_hb_blob_get_length=wasmExports["hb_blob_get_length"];Module["_hb_blob_get_data"]=_hb_blob_get_data=wasmExports["hb_blob_get_data"];Module["_hb_buffer_serialize"]=_hb_buffer_serialize=wasmExports["hb_buffer_serialize"];Module["_hb_buffer_create"]=_hb_buffer_create=wasmExports["hb_buffer_create"];Module["_hb_buffer_reset"]=_hb_buffer_reset=wasmExports["hb_buffer_reset"];Module["_hb_buffer_reference"]=_hb_buffer_reference=wasmExports["hb_buffer_reference"];Module["_hb_buffer_destroy"]=_hb_buffer_destroy=wasmExports["hb_buffer_destroy"];Module["_hb_buffer_get_content_type"]=_hb_buffer_get_content_type=wasmExports["hb_buffer_get_content_type"];Module["_hb_buffer_set_direction"]=_hb_buffer_set_direction=wasmExports["hb_buffer_set_direction"];Module["_hb_buffer_set_script"]=_hb_buffer_set_script=wasmExports["hb_buffer_set_script"];Module["_hb_buffer_set_language"]=_hb_buffer_set_language=wasmExports["hb_buffer_set_language"];Module["_hb_buffer_set_flags"]=_hb_buffer_set_flags=wasmExports["hb_buffer_set_flags"];Module["_hb_buffer_set_cluster_level"]=_hb_buffer_set_cluster_level=wasmExports["hb_buffer_set_cluster_level"];Module["_hb_buffer_clear_contents"]=_hb_buffer_clear_contents=wasmExports["hb_buffer_clear_contents"];Module["_hb_buffer_get_length"]=_hb_buffer_get_length=wasmExports["hb_buffer_get_length"];Module["_hb_buffer_get_glyph_infos"]=_hb_buffer_get_glyph_infos=wasmExports["hb_buffer_get_glyph_infos"];Module["_hb_buffer_get_glyph_positions"]=_hb_buffer_get_glyph_positions=wasmExports["hb_buffer_get_glyph_positions"];Module["_hb_glyph_info_get_glyph_flags"]=_hb_glyph_info_get_glyph_flags=wasmExports["hb_glyph_info_get_glyph_flags"];Module["_hb_buffer_guess_segment_properties"]=_hb_buffer_guess_segment_properties=wasmExports["hb_buffer_guess_segment_properties"];Module["_hb_buffer_add_utf8"]=_hb_buffer_add_utf8=wasmExports["hb_buffer_add_utf8"];Module["_hb_buffer_add_utf16"]=_hb_buffer_add_utf16=wasmExports["hb_buffer_add_utf16"];Module["_hb_buffer_add_codepoints"]=_hb_buffer_add_codepoints=wasmExports["hb_buffer_add_codepoints"];Module["_hb_buffer_set_message_func"]=_hb_buffer_set_message_func=wasmExports["hb_buffer_set_message_func"];Module["_hb_language_from_string"]=_hb_language_from_string=wasmExports["hb_language_from_string"];Module["_hb_language_to_string"]=_hb_language_to_string=wasmExports["hb_language_to_string"];Module["_hb_script_from_string"]=_hb_script_from_string=wasmExports["hb_script_from_string"];Module["_hb_version"]=_hb_version=wasmExports["hb_version"];Module["_hb_version_string"]=_hb_version_string=wasmExports["hb_version_string"];Module["_hb_feature_from_string"]=_hb_feature_from_string=wasmExports["hb_feature_from_string"];Module["_malloc"]=_malloc=wasmExports["malloc"];Module["_free"]=_free=wasmExports["free"];Module["_hb_draw_funcs_set_move_to_func"]=_hb_draw_funcs_set_move_to_func=wasmExports["hb_draw_funcs_set_move_to_func"];Module["_hb_draw_funcs_set_line_to_func"]=_hb_draw_funcs_set_line_to_func=wasmExports["hb_draw_funcs_set_line_to_func"];Module["_hb_draw_funcs_set_quadratic_to_func"]=_hb_draw_funcs_set_quadratic_to_func=wasmExports["hb_draw_funcs_set_quadratic_to_func"];Module["_hb_draw_funcs_set_cubic_to_func"]=_hb_draw_funcs_set_cubic_to_func=wasmExports["hb_draw_funcs_set_cubic_to_func"];Module["_hb_draw_funcs_set_close_path_func"]=_hb_draw_funcs_set_close_path_func=wasmExports["hb_draw_funcs_set_close_path_func"];Module["_hb_draw_funcs_create"]=_hb_draw_funcs_create=wasmExports["hb_draw_funcs_create"];Module["_hb_draw_funcs_destroy"]=_hb_draw_funcs_destroy=wasmExports["hb_draw_funcs_destroy"];Module["_hb_face_create"]=_hb_face_create=wasmExports["hb_face_create"];Module["_hb_face_destroy"]=_hb_face_destroy=wasmExports["hb_face_destroy"];Module["_hb_face_reference_table"]=_hb_face_reference_table=wasmExports["hb_face_reference_table"];Module["_hb_face_get_upem"]=_hb_face_get_upem=wasmExports["hb_face_get_upem"];Module["_hb_face_collect_unicodes"]=_hb_face_collect_unicodes=wasmExports["hb_face_collect_unicodes"];Module["_hb_font_funcs_create"]=_hb_font_funcs_create=wasmExports["hb_font_funcs_create"];Module["_hb_font_funcs_destroy"]=_hb_font_funcs_destroy=wasmExports["hb_font_funcs_destroy"];Module["_hb_font_funcs_set_font_h_extents_func"]=_hb_font_funcs_set_font_h_extents_func=wasmExports["hb_font_funcs_set_font_h_extents_func"];Module["_hb_font_funcs_set_font_v_extents_func"]=_hb_font_funcs_set_font_v_extents_func=wasmExports["hb_font_funcs_set_font_v_extents_func"];Module["_hb_font_funcs_set_nominal_glyph_func"]=_hb_font_funcs_set_nominal_glyph_func=wasmExports["hb_font_funcs_set_nominal_glyph_func"];Module["_hb_font_funcs_set_nominal_glyphs_func"]=_hb_font_funcs_set_nominal_glyphs_func=wasmExports["hb_font_funcs_set_nominal_glyphs_func"];Module["_hb_font_funcs_set_variation_glyph_func"]=_hb_font_funcs_set_variation_glyph_func=wasmExports["hb_font_funcs_set_variation_glyph_func"];Module["_hb_font_funcs_set_glyph_h_advance_func"]=_hb_font_funcs_set_glyph_h_advance_func=wasmExports["hb_font_funcs_set_glyph_h_advance_func"];Module["_hb_font_funcs_set_glyph_v_advance_func"]=_hb_font_funcs_set_glyph_v_advance_func=wasmExports["hb_font_funcs_set_glyph_v_advance_func"];Module["_hb_font_funcs_set_glyph_h_advances_func"]=_hb_font_funcs_set_glyph_h_advances_func=wasmExports["hb_font_funcs_set_glyph_h_advances_func"];Module["_hb_font_funcs_set_glyph_v_advances_func"]=_hb_font_funcs_set_glyph_v_advances_func=wasmExports["hb_font_funcs_set_glyph_v_advances_func"];Module["_hb_font_funcs_set_glyph_h_origin_func"]=_hb_font_funcs_set_glyph_h_origin_func=wasmExports["hb_font_funcs_set_glyph_h_origin_func"];Module["_hb_font_funcs_set_glyph_v_origin_func"]=_hb_font_funcs_set_glyph_v_origin_func=wasmExports["hb_font_funcs_set_glyph_v_origin_func"];Module["_hb_font_funcs_set_glyph_h_kerning_func"]=_hb_font_funcs_set_glyph_h_kerning_func=wasmExports["hb_font_funcs_set_glyph_h_kerning_func"];Module["_hb_font_funcs_set_glyph_extents_func"]=_hb_font_funcs_set_glyph_extents_func=wasmExports["hb_font_funcs_set_glyph_extents_func"];Module["_hb_font_funcs_set_glyph_name_func"]=_hb_font_funcs_set_glyph_name_func=wasmExports["hb_font_funcs_set_glyph_name_func"];Module["_hb_font_funcs_set_glyph_from_name_func"]=_hb_font_funcs_set_glyph_from_name_func=wasmExports["hb_font_funcs_set_glyph_from_name_func"];Module["_hb_font_get_h_extents"]=_hb_font_get_h_extents=wasmExports["hb_font_get_h_extents"];Module["_hb_font_get_v_extents"]=_hb_font_get_v_extents=wasmExports["hb_font_get_v_extents"];Module["_hb_font_get_glyph_h_advance"]=_hb_font_get_glyph_h_advance=wasmExports["hb_font_get_glyph_h_advance"];Module["_hb_font_get_glyph_v_advance"]=_hb_font_get_glyph_v_advance=wasmExports["hb_font_get_glyph_v_advance"];Module["_hb_font_get_glyph_h_origin"]=_hb_font_get_glyph_h_origin=wasmExports["hb_font_get_glyph_h_origin"];Module["_hb_font_get_glyph_v_origin"]=_hb_font_get_glyph_v_origin=wasmExports["hb_font_get_glyph_v_origin"];Module["_hb_font_get_glyph_extents"]=_hb_font_get_glyph_extents=wasmExports["hb_font_get_glyph_extents"];Module["_hb_font_get_glyph_from_name"]=_hb_font_get_glyph_from_name=wasmExports["hb_font_get_glyph_from_name"];Module["_hb_font_draw_glyph"]=_hb_font_draw_glyph=wasmExports["hb_font_draw_glyph"];Module["_hb_font_glyph_to_string"]=_hb_font_glyph_to_string=wasmExports["hb_font_glyph_to_string"];Module["_hb_font_create"]=_hb_font_create=wasmExports["hb_font_create"];Module["_hb_font_set_variations"]=_hb_font_set_variations=wasmExports["hb_font_set_variations"];Module["_hb_font_create_sub_font"]=_hb_font_create_sub_font=wasmExports["hb_font_create_sub_font"];Module["_hb_font_reference"]=_hb_font_reference=wasmExports["hb_font_reference"];Module["_hb_font_destroy"]=_hb_font_destroy=wasmExports["hb_font_destroy"];Module["_hb_font_set_funcs"]=_hb_font_set_funcs=wasmExports["hb_font_set_funcs"];Module["_hb_font_set_scale"]=_hb_font_set_scale=wasmExports["hb_font_set_scale"];Module["_hb_ot_layout_get_glyph_class"]=_hb_ot_layout_get_glyph_class=wasmExports["hb_ot_layout_get_glyph_class"];Module["_hb_ot_layout_table_get_script_tags"]=_hb_ot_layout_table_get_script_tags=wasmExports["hb_ot_layout_table_get_script_tags"];Module["_hb_ot_layout_table_get_feature_tags"]=_hb_ot_layout_table_get_feature_tags=wasmExports["hb_ot_layout_table_get_feature_tags"];Module["_hb_ot_layout_script_get_language_tags"]=_hb_ot_layout_script_get_language_tags=wasmExports["hb_ot_layout_script_get_language_tags"];Module["_hb_ot_layout_language_get_feature_tags"]=_hb_ot_layout_language_get_feature_tags=wasmExports["hb_ot_layout_language_get_feature_tags"];Module["_hb_ot_layout_feature_get_name_ids"]=_hb_ot_layout_feature_get_name_ids=wasmExports["hb_ot_layout_feature_get_name_ids"];Module["_hb_ot_name_list_names"]=_hb_ot_name_list_names=wasmExports["hb_ot_name_list_names"];Module["_hb_ot_name_get_utf16"]=_hb_ot_name_get_utf16=wasmExports["hb_ot_name_get_utf16"];Module["_hb_set_create"]=_hb_set_create=wasmExports["hb_set_create"];Module["_hb_set_destroy"]=_hb_set_destroy=wasmExports["hb_set_destroy"];Module["_hb_ot_tag_to_script"]=_hb_ot_tag_to_script=wasmExports["hb_ot_tag_to_script"];Module["_hb_ot_tag_to_language"]=_hb_ot_tag_to_language=wasmExports["hb_ot_tag_to_language"];Module["_hb_ot_var_get_axis_infos"]=_hb_ot_var_get_axis_infos=wasmExports["hb_ot_var_get_axis_infos"];Module["_hb_set_get_population"]=_hb_set_get_population=wasmExports["hb_set_get_population"];Module["_hb_set_next_many"]=_hb_set_next_many=wasmExports["hb_set_next_many"];Module["_hb_shape"]=_hb_shape=wasmExports["hb_shape"];__emscripten_timeout=wasmExports["_emscripten_timeout"];__emscripten_stack_restore=wasmExports["_emscripten_stack_restore"];__emscripten_stack_alloc=wasmExports["_emscripten_stack_alloc"];_emscripten_stack_get_current=wasmExports["emscripten_stack_get_current"]}var wasmImports={_abort_js:__abort_js,_emscripten_runtime_keepalive_clear:__emscripten_runtime_keepalive_clear,_setitimer_js:__setitimer_js,emscripten_resize_heap:_emscripten_resize_heap,proc_exit:_proc_exit};var wasmExports=await createWasm();function run(){if(runDependencies>0){dependenciesFulfilled=run;return}preRun();if(runDependencies>0){dependenciesFulfilled=run;return}function doRun(){Module["calledRun"]=true;if(ABORT)return;initRuntime();readyPromiseResolve?.(Module);Module["onRuntimeInitialized"]?.();postRun()}if(Module["setStatus"]){Module["setStatus"]("Running...");setTimeout(()=>{setTimeout(()=>Module["setStatus"](""),1);doRun()},1)}else{doRun()}}function preInit(){if(Module["preInit"]){if(typeof Module["preInit"]=="function")Module["preInit"]=[Module["preInit"]];while(Module["preInit"].length>0){Module["preInit"].shift()()}}}preInit();run();if(runtimeInitialized){moduleRtn=Module}else{moduleRtn=new Promise((resolve,reject)=>{readyPromiseResolve=resolve;readyPromiseReject=reject})}
;return moduleRtn}})();if(typeof exports==="object"&&typeof module==="object"){module.exports=createHarfBuzz;module.exports.default=createHarfBuzz}else if(typeof define==="function"&&define["amd"])define([],()=>createHarfBuzz);

;
function hbjs(Module) {
  'use strict';

  var exports = Module.wasmExports;
  var utf8Decoder = new TextDecoder("utf8");
  var utf8Encoder = new TextEncoder("utf8");
  let addFunction = Module.addFunction;
  let removeFunction = Module.removeFunction;
  let stackSave = Module.stackSave;
  let stackRestore = Module.stackRestore;
  let stackAlloc = Module.stackAlloc;

  var freeFuncPtr = addFunction(function (ptr) { exports.free(ptr); }, 'vi');

  const TRACE_PHASE_DONT_STOP = 0;
  const TRACE_PHASE_GSUB = 1;
  const TRACE_PHASE_GPOS = 2;

  const STATIC_ARRAY_SIZE = 128

  const HB_MEMORY_MODE_WRITABLE = 2;
  const HB_SET_VALUE_INVALID = -1;
  const HB_OT_NAME_ID_INVALID = 0xFFFF;

  const bufferContentType = {
    0: "INVALID",
    1: "UNICODE",
    2: "GLYPHS",
  };
  const bufferSerializeFlags = {
    "DEFAULT": 0x00000000,
    "NO_CLUSTERS": 0x00000001,
    "NO_POSITIONS": 0x00000002,
    "NO_GLYPH_NAMES": 0x00000004,
    "GLYPH_EXTENTS": 0x00000008,
    "GLYPH_FLAGS": 0x00000010,
    "NO_ADVANCES": 0x00000020,
  };

  const bufferFlags = {
    "DEFAULT": 0x00000000,
    "BOT": 0x00000001,
    "EOT": 0x00000002,
    "PRESERVE_DEFAULT_IGNORABLES": 0x00000004,
    "REMOVE_DEFAULT_IGNORABLES": 0x00000008,
    "DO_NOT_INSERT_DOTTED_CIRCLE": 0x00000010,
    "VERIFY": 0x00000020,
    "PRODUCE_UNSAFE_TO_CONCAT": 0x00000040,
    "PRODUCE_SAFE_TO_INSERT_TATWEEL": 0x00000080,
  };

  function _hb_tag(s) {
    return (
      (s.charCodeAt(0) & 0xFF) << 24 |
      (s.charCodeAt(1) & 0xFF) << 16 |
      (s.charCodeAt(2) & 0xFF) << 8 |
      (s.charCodeAt(3) & 0xFF) << 0
    );
  }

  function _hb_untag(tag) {
    return [
      String.fromCharCode((tag >> 24) & 0xFF),
      String.fromCharCode((tag >> 16) & 0xFF),
      String.fromCharCode((tag >> 8) & 0xFF),
      String.fromCharCode((tag >> 0) & 0xFF)
    ].join('');
  }

  function _utf8_ptr_to_string(ptr, length) {
    let end;
    if (length === undefined) end = Module.HEAPU8.indexOf(0, ptr);
    else end = ptr + length;
    return utf8Decoder.decode(Module.HEAPU8.subarray(ptr, end));
  }

  function _utf16_ptr_to_string(ptr, length) {
    let end = ptr / 2 + length;
    return String.fromCharCode.apply(null, Module.HEAPU16.subarray(ptr / 2, end));
  }

  /**
  * Use when you know the input range should be ASCII.
  * Faster than encoding to UTF-8
  **/
  function _string_to_ascii_ptr(text) {
    const ptr = exports.malloc(text.length + 1);
    for (let i = 0; i < text.length; ++i) {
      const char = text.charCodeAt(i);
      if (char > 127) throw new Error('Expected ASCII text');
      Module.HEAPU8[ptr + i] = char;
    }
    Module.HEAPU8[ptr + text.length] = 0;
    return {
      ptr: ptr,
      length: text.length,
      free: function () { exports.free(ptr); }
    };
  }

  function _string_to_utf8_ptr(text) {
    const ptr = exports.malloc(text.length);
    utf8Encoder.encodeInto(text, Module.HEAPU8.subarray(ptr, ptr + text.length));
    return {
      ptr: ptr,
      length: text.length,
      free: function () { exports.free(ptr); }
    };
  }

  function _string_to_utf16_ptr(text) {
    const ptr = exports.malloc(text.length * 2);
    const words = Module.HEAPU16.subarray(ptr / 2, ptr / 2 + text.length);
    for (let i = 0; i < words.length; ++i) words[i] = text.charCodeAt(i);
    return {
      ptr: ptr,
      length: words.length,
      free: function () { exports.free(ptr); }
    };
  }

  function _language_to_string(language) {
    var ptr = exports.hb_language_to_string(language);
    return _utf8_ptr_to_string(ptr);
  }

  function _language_from_string(str) {
    var languageStr = _string_to_ascii_ptr(str);
    var languagePtr = exports.hb_language_from_string(languageStr.ptr, -1);
    languageStr.free();
    return languagePtr;
  }

  /**
  * Create an object representing a Harfbuzz blob.
  * @param {string} blob A blob of binary data (usually the contents of a font file).
  **/
  function createBlob(blob) {
    var blobPtr = exports.malloc(blob.byteLength);
    Module.HEAPU8.set(new Uint8Array(blob), blobPtr);
    var ptr = exports.hb_blob_create(blobPtr, blob.byteLength, HB_MEMORY_MODE_WRITABLE, blobPtr, freeFuncPtr);
    return {
      ptr: ptr,
      /**
      * Free the object.
      */
      destroy: function () { exports.hb_blob_destroy(ptr); }
    };
  }

  /**
   * Return the typed array of HarfBuzz set contents.
   * @param {number} setPtr Pointer of set
   * @returns {Uint32Array} Typed array instance
   */
  function _typed_array_from_set(setPtr) {
    const setCount = exports.hb_set_get_population(setPtr);
    const arrayPtr = exports.malloc(setCount << 2);
    const arrayOffset = arrayPtr >> 2;
    const array = Module.HEAPU32.subarray(arrayOffset, arrayOffset + setCount);
    Module.HEAPU32.set(array, arrayOffset);
    exports.hb_set_next_many(setPtr, HB_SET_VALUE_INVALID, arrayPtr, setCount);
    return array;
  }

  /**
  * Create an object representing a Harfbuzz face.
  * @param {object} blob An object returned from `createBlob`.
  * @param {number} index The index of the font in the blob. (0 for most files,
  *  or a 0-indexed font number if the `blob` came form a TTC/OTC file.)
  **/
  function createFace(blob, index) {
    var ptr = exports.hb_face_create(blob.ptr, index);
    const upem = exports.hb_face_get_upem(ptr);
    return {
      ptr: ptr,
      upem,
      /**
       * Return the binary contents of an OpenType table.
       * @param {string} table Table name
       */
      reference_table: function (table) {
        var blob = exports.hb_face_reference_table(ptr, _hb_tag(table));
        var length = exports.hb_blob_get_length(blob);
        if (!length) { return; }
        var blobptr = exports.hb_blob_get_data(blob, null);
        var table_string = Module.HEAPU8.subarray(blobptr, blobptr + length);
        return table_string;
      },
      /**
       * Return variation axis infos
       */
      getAxisInfos: function () {
        var sp = stackSave();
        var axis = stackAlloc(64 * 32);
        var c = stackAlloc(4);
        Module.HEAPU32[c / 4] = 64;
        exports.hb_ot_var_get_axis_infos(ptr, 0, c, axis);
        var result = {};
        Array.from({ length: Module.HEAPU32[c / 4] }).forEach(function (_, i) {
          result[_hb_untag(Module.HEAPU32[axis / 4 + i * 8 + 1])] = {
            min: Module.HEAPF32[axis / 4 + i * 8 + 4],
            default: Module.HEAPF32[axis / 4 + i * 8 + 5],
            max: Module.HEAPF32[axis / 4 + i * 8 + 6]
          };
        });
        stackRestore(sp);
        return result;
      },
      /**
       * Return unicodes the face supports
       */
      collectUnicodes: function () {
        var unicodeSetPtr = exports.hb_set_create();
        exports.hb_face_collect_unicodes(ptr, unicodeSetPtr);
        var result = _typed_array_from_set(unicodeSetPtr);
        exports.hb_set_destroy(unicodeSetPtr);
        return result;
      },
      /**
       * Return all scripts enumerated in the specified face's
       * GSUB table or GPOS table.
       * @param {string} table: The table to query, either "GSUB" or "GPOS".
       **/
      getTableScriptTags: function (table) {
        var sp = stackSave();
        var tableTag = _hb_tag(table);
        var startOffset = 0;
        var scriptCount = STATIC_ARRAY_SIZE;
        var scriptCountPtr = stackAlloc(4);
        var scriptTagsPtr = stackAlloc(STATIC_ARRAY_SIZE * 4);
        var tags = [];
        while (scriptCount == STATIC_ARRAY_SIZE) {
          Module.HEAPU32[scriptCountPtr / 4] = scriptCount;
          exports.hb_ot_layout_table_get_script_tags(ptr, tableTag, startOffset,
            scriptCountPtr, scriptTagsPtr);
          scriptCount = Module.HEAPU32[scriptCountPtr / 4];
          var scriptTags = Module.HEAPU32.subarray(scriptTagsPtr / 4,
            scriptTagsPtr / 4 + scriptCount);
          tags.push(...Array.from(scriptTags).map(_hb_untag));
          startOffset += scriptCount;
        }
        stackRestore(sp);
        return tags;
      },
      /**
       * Return all features enumerated in the specified face's
       * GSUB table or GPOS table.
       * @param {string} table: The table to query, either "GSUB" or "GPOS".
       **/
      getTableFeatureTags: function (table) {
        var sp = stackSave();
        var tableTag = _hb_tag(table);
        var startOffset = 0;
        var featureCount = STATIC_ARRAY_SIZE;
        var featureCountPtr = stackAlloc(4);
        var featureTagsPtr = stackAlloc(STATIC_ARRAY_SIZE * 4);
        var tags = [];
        while (featureCount == STATIC_ARRAY_SIZE) {
          Module.HEAPU32[featureCountPtr / 4] = featureCount;
          exports.hb_ot_layout_table_get_feature_tags(ptr, tableTag, startOffset,
            featureCountPtr, featureTagsPtr);
          featureCount = Module.HEAPU32[featureCountPtr / 4];
          var scriptTags = Module.HEAPU32.subarray(featureTagsPtr / 4,
            featureTagsPtr / 4 + featureCount);
          tags.push(...Array.from(scriptTags).map(_hb_untag));
          startOffset += featureCount;
        }
        stackRestore(sp);
        return tags;

      },
      /**
       * Return language tags in the given face's GSUB or GPOS table, underneath
       * the specified script index.
       * @param {string} table: The table to query, either "GSUB" or "GPOS".
       * @param {number} scriptIndex: The index of the script to query.
       **/
      getScriptLanguageTags: function (table, scriptIndex) {
        var sp = stackSave();
        var tableTag = _hb_tag(table);
        var startOffset = 0;
        var languageCount = STATIC_ARRAY_SIZE;
        var languageCountPtr = stackAlloc(4);
        var languageTagsPtr = stackAlloc(STATIC_ARRAY_SIZE * 4);
        var tags = [];
        while (languageCount == STATIC_ARRAY_SIZE) {
          Module.HEAPU32[languageCountPtr / 4] = languageCount;
          exports.hb_ot_layout_script_get_language_tags(ptr, tableTag, scriptIndex, startOffset,
            languageCountPtr, languageTagsPtr);
          languageCount = Module.HEAPU32[languageCountPtr / 4];
          var languageTags = Module.HEAPU32.subarray(languageTagsPtr / 4,
            languageTagsPtr / 4 + languageCount);
          tags.push(...Array.from(languageTags).map(_hb_untag));
          startOffset += languageCount;
        }
        stackRestore(sp);
        return tags;
      },
      /**
       * Return all features in the specified face's GSUB table or GPOS table,
       * underneath the specified script and language.
       * @param {string} table: The table to query, either "GSUB" or "GPOS".
       * @param {number} scriptIndex: The index of the script to query.
       * @param {number} languageIndex: The index of the language to query.
       **/
      getLanguageFeatureTags: function (table, scriptIndex, languageIndex) {
        var sp = stackSave();
        var tableTag = _hb_tag(table);
        var startOffset = 0;
        var featureCount = STATIC_ARRAY_SIZE;
        var featureCountPtr = stackAlloc(4);
        var featureTagsPtr = stackAlloc(STATIC_ARRAY_SIZE * 4);
        var tags = [];
        while (featureCount == STATIC_ARRAY_SIZE) {
          Module.HEAPU32[featureCountPtr / 4] = featureCount;
          exports.hb_ot_layout_language_get_feature_tags(ptr, tableTag, scriptIndex, languageIndex, startOffset,
            featureCountPtr, featureTagsPtr);
          featureCount = Module.HEAPU32[featureCountPtr / 4];
          var featureTags = Module.HEAPU32.subarray(featureTagsPtr / 4,
            featureTagsPtr / 4 + featureCount);
          tags.push(...Array.from(featureTags).map(_hb_untag));
          startOffset += featureCount;
        }
        stackRestore(sp);
        return tags;
      },
      /**
       * Get the GDEF class of the requested glyph.
       * @param {number} glyph The glyph to get the class of.
       * @returns {string} The class of the glyph. Which can be either
       *   UNCLASSIFIED, BASE_GLYPH, LIGATURE, MARK, or COMPONENT.
       **/
      getGlyphClass: function (glyph) {
        const gclass = exports.hb_ot_layout_get_glyph_class(ptr, glyph);
        switch (gclass) {
          case 0:
            return 'UNCLASSIFIED';
          case 1:
            return 'BASE_GLYPH';
          case 2:
            return 'LIGATURE';
          case 3:
            return 'MARK';
          case 4:
            return 'COMPONENT';
        }
      },
      /**
       * Return all names in the specified face's name table.
       **/
      listNames: function () {
        var sp = stackSave();
        var numEntriesPtr = stackAlloc(4);
        var entriesPtr = exports.hb_ot_name_list_names(ptr, numEntriesPtr);
        var numEntries = Module.HEAPU32[numEntriesPtr / 4];
        var entries = [];
        for (var i = 0; i < numEntries; i++) {
          // FIXME: this depends on the struct memory layout.
          // A more robust way would involve ading helper C functions to access
          // the struct and use them here.
          entries.push({
            nameId: Module.HEAPU32[(entriesPtr / 4) + (i * 3)],
            language: _language_to_string(Module.HEAPU32[(entriesPtr / 4) + (i * 3) + 2])
          });
        }
        stackRestore(sp);
        return entries;
      },
      /**
       * Get the name of the specified face.
       * @param {number} nameId The ID of the name to get.
       * @param {string} language The language of the name to get.
       **/
      getName: function (nameId, language) {
        var sp = stackSave();
        var languagePtr = _language_from_string(language);
        var nameLen = exports.hb_ot_name_get_utf16(ptr, nameId, languagePtr, 0, 0) + 1;
        var textSizePtr = stackAlloc(4);
        var textPtr = exports.malloc(nameLen * 2);
        Module.HEAPU32[textSizePtr / 4] = nameLen;
        exports.hb_ot_name_get_utf16(ptr, nameId, languagePtr, textSizePtr, textPtr);
        var name = _utf16_ptr_to_string(textPtr, nameLen - 1);
        exports.free(textPtr);
        stackRestore(sp);
        return name;
      },
      /**
       * Get the name IDs of the specified feature.
       * @param {string} table The table to query, either "GSUB" or "GPOS".
       * @param {number} featureIndex The index of the feature to query.
       **/
      getFeatureNameIds: function (table, featureIndex) {
        var sp = stackSave();
        var tableTag = _hb_tag(table);
        var labelIdPtr = stackAlloc(4);
        var tooltipIdPtr = stackAlloc(4);
        var sampleIdPtr = stackAlloc(4);
        var numNamedParametersPtr = stackAlloc(4);
        var firstParameterIdPtr = stackAlloc(4);

        var found = exports.hb_ot_layout_feature_get_name_ids(ptr, tableTag, featureIndex,
          labelIdPtr, tooltipIdPtr, sampleIdPtr, numNamedParametersPtr, firstParameterIdPtr);

        var names = null;
        if (found) {
          let uiLabelNameId = Module.HEAPU32[labelIdPtr / 4];
          let uiTooltipTextNameId = Module.HEAPU32[tooltipIdPtr / 4];
          let sampleTextNameId = Module.HEAPU32[sampleIdPtr / 4];
          let numNamedParameters = Module.HEAPU32[numNamedParametersPtr / 4];
          let firstParameterId = Module.HEAPU32[firstParameterIdPtr / 4];
          let paramUiLabelNameIds = Array(numNamedParameters).fill().map((_, i) => firstParameterId + i);
          names = {
            uiLabelNameId: uiLabelNameId == HB_OT_NAME_ID_INVALID ? null : uiLabelNameId,
            uiTooltipTextNameId: uiTooltipTextNameId == HB_OT_NAME_ID_INVALID ? null : uiTooltipTextNameId,
            sampleTextNameId: sampleTextNameId == HB_OT_NAME_ID_INVALID ? null : sampleTextNameId,
            paramUiLabelNameIds: paramUiLabelNameIds
          };
        }

        stackRestore(sp);
        return names;
      },
      /**
       * Free the object.
       */
      destroy: function () {
        exports.hb_face_destroy(ptr);
      },
    };
  }

  var pathBuffer = "";

  /**
  * Create an object representing a Harfbuzz font.
  * @param {object} blob An object returned from `createFace`.
  * @param {number} ptr Optional pointer to an existing font.
  **/
  function createFont(face, ptr) {
    var ptr = ptr ? exports.hb_font_reference(ptr) : exports.hb_font_create(face.ptr);
    var drawFuncsPtr = null;
    var moveToPtr = null;
    var lineToPtr = null;
    var cubicToPtr = null;
    var quadToPtr = null;
    var closePathPtr = null;

    /**
    * Return a glyph as an SVG path string.
    * @param {number} glyphId ID of the requested glyph in the font.
    **/
    function glyphToPath(glyphId) {
      if (!drawFuncsPtr) {
        var moveTo = function (dfuncs, draw_data, draw_state, to_x, to_y, user_data) {
          pathBuffer += `M${to_x},${to_y}`;
        }
        var lineTo = function (dfuncs, draw_data, draw_state, to_x, to_y, user_data) {
          pathBuffer += `L${to_x},${to_y}`;
        }
        var cubicTo = function (dfuncs, draw_data, draw_state, c1_x, c1_y, c2_x, c2_y, to_x, to_y, user_data) {
          pathBuffer += `C${c1_x},${c1_y} ${c2_x},${c2_y} ${to_x},${to_y}`;
        }
        var quadTo = function (dfuncs, draw_data, draw_state, c_x, c_y, to_x, to_y, user_data) {
          pathBuffer += `Q${c_x},${c_y} ${to_x},${to_y}`;
        }
        var closePath = function (dfuncs, draw_data, draw_state, user_data) {
          pathBuffer += 'Z';
        }

        moveToPtr = addFunction(moveTo, 'viiiffi');
        lineToPtr = addFunction(lineTo, 'viiiffi');
        cubicToPtr = addFunction(cubicTo, 'viiiffffffi');
        quadToPtr = addFunction(quadTo, 'viiiffffi');
        closePathPtr = addFunction(closePath, 'viiii');
        drawFuncsPtr = exports.hb_draw_funcs_create();
        exports.hb_draw_funcs_set_move_to_func(drawFuncsPtr, moveToPtr, 0, 0);
        exports.hb_draw_funcs_set_line_to_func(drawFuncsPtr, lineToPtr, 0, 0);
        exports.hb_draw_funcs_set_cubic_to_func(drawFuncsPtr, cubicToPtr, 0, 0);
        exports.hb_draw_funcs_set_quadratic_to_func(drawFuncsPtr, quadToPtr, 0, 0);
        exports.hb_draw_funcs_set_close_path_func(drawFuncsPtr, closePathPtr, 0, 0);
      }

      pathBuffer = "";
      exports.hb_font_draw_glyph(ptr, glyphId, drawFuncsPtr, 0);
      return pathBuffer;
    }

    /**
     * Return glyph name.
     * @param {number} glyphId ID of the requested glyph in the font.
     **/
    function glyphName(glyphId) {
      var sp = stackSave();
      var strSize = 256;
      var strPtr = stackAlloc(strSize);
      exports.hb_font_glyph_to_string(ptr, glyphId, strPtr, strSize);
      var name = _utf8_ptr_to_string(strPtr);
      stackRestore(sp);
      return name;
    }

    return {
      ptr: ptr,
      /**
       * Create a sub font.
       * @returns {object} Object representing the sub font.
       **/
      subFont: function () {
        return createFont(null, exports.hb_font_create_sub_font(ptr));
      },
      /**
       * Return font horizontal extents.
       * @returns {object} Object with ascender, descender, and lineGap properties.
       **/
      hExtents: function () {
        var sp = stackSave();
        var extentsPtr = stackAlloc(48);
        exports.hb_font_get_h_extents(ptr, extentsPtr);
        var extents = {
          ascender: Module.HEAP32[extentsPtr / 4],
          descender: Module.HEAP32[extentsPtr / 4 + 1],
          lineGap: Module.HEAP32[extentsPtr / 4 + 2],
        };
        stackRestore(sp);
        return extents;
      },
      /**
       * Return font vertical extents.
       * @returns {object} Object with ascender, descender, and lineGap properties.
       **/
      vExtents: function () {
        var sp = stackSave();
        var extentsPtr = stackAlloc(48);
        exports.hb_font_get_v_extents(ptr, extentsPtr);
        var extents = {
          ascender: Module.HEAP32[extentsPtr / 4],
          descender: Module.HEAP32[extentsPtr / 4 + 1],
          lineGap: Module.HEAP32[extentsPtr / 4 + 2],
        };
        stackRestore(sp);
        return extents;
      },
      glyphName: glyphName,
      glyphToPath: glyphToPath,
      /**
       * Return glyph horizontal advance.
       * @param {number} glyphId ID of the requested glyph in the font.
       **/
      glyphHAdvance: function (glyphId) {
        return exports.hb_font_get_glyph_h_advance(ptr, glyphId);
      },
      /**
       * Return glyph vertical advance.
       * @param {number} glyphId ID of the requested glyph in the font.
       **/
      glyphVAdvance: function (glyphId) {
        return exports.hb_font_get_glyph_v_advance(ptr, glyphId);
      },
      /**
       * Return glyph horizontal origin.
       * @param {number} glyphId ID of the requested glyph in the font.
       **/
      glyphHOrigin: function (glyphId) {
        var sp = stackSave();
        let xPtr = stackAlloc(4);
        let yPtr = stackAlloc(4);
        let origin = null;
        if (exports.hb_font_get_glyph_h_origin(ptr, glyphId, xPtr, yPtr)) {
          origin = [Module.HEAP32[xPtr / 4], Module.HEAP32[yPtr / 4]];
        }
        stackRestore(sp);
        return origin;
      },
      /**
       * Return glyph vertical origin.
       * @param {number} glyphId ID of the requested glyph in the font.
       **/
      glyphVOrigin: function (glyphId) {
        var sp = stackSave();
        let xPtr = stackAlloc(4);
        let yPtr = stackAlloc(4);
        let origin = null;
        if (exports.hb_font_get_glyph_v_origin(ptr, glyphId, xPtr, yPtr)) {
          origin = [Module.HEAP32[xPtr / 4], Module.HEAP32[yPtr / 4]];
        }
        stackRestore(sp);
        return origin;
      },
      /**
       * Return glyph extents.
       * @param {number} glyphId ID of the requested glyph in the font.
       **/
      glyphExtents: function (glyphId) {
        var sp = stackSave();
        var extentsPtr = stackAlloc(16);
        var extents = null;
        if (exports.hb_font_get_glyph_extents(ptr, glyphId, extentsPtr)) {
          extents = {
            xBearing: Module.HEAP32[extentsPtr / 4],
            yBearing: Module.HEAP32[extentsPtr / 4 + 1],
            width: Module.HEAP32[extentsPtr / 4 + 2],
            height: Module.HEAP32[extentsPtr / 4 + 3]
          };
        }
        stackRestore(sp);
        return extents;
      },
      /**
       * Return glyph ID from name.
       * @param {string} name Name of the requested glyph in the font.
       **/
      glyphFromName: function (name) {
        var sp = stackSave();
        var glyphIdPtr = stackAlloc(4);
        var namePtr = _string_to_utf8_ptr(name);
        var glyphId = null;
        if (exports.hb_font_get_glyph_from_name(ptr, namePtr.ptr, namePtr.length, glyphIdPtr)) {
          glyphId = Module.HEAPU32[glyphIdPtr / 4];
        }
        namePtr.free();
        stackRestore(sp);
        return glyphId;
      },
      /**
      * Return a glyph as a JSON path string
      * based on format described on https://svgwg.org/specs/paths/#InterfaceSVGPathSegment
      * @param {number} glyphId ID of the requested glyph in the font.
      **/
      glyphToJson: function (glyphId) {
        var path = glyphToPath(glyphId);
        return path.replace(/([MLQCZ])/g, '|$1 ').split('|').filter(function (x) { return x.length; }).map(function (x) {
          var row = x.split(/[ ,]/g);
          return { type: row[0], values: row.slice(1).filter(function (x) { return x.length; }).map(function (x) { return +x; }) };
        });
      },
      /**
      * Set the font's scale factor, affecting the position values returned from
      * shaping.
      * @param {number} xScale Units to scale in the X dimension.
      * @param {number} yScale Units to scale in the Y dimension.
      **/
      setScale: function (xScale, yScale) {
        exports.hb_font_set_scale(ptr, xScale, yScale);
      },
      /**
       * Set the font's variations.
       * @param {object} variations Dictionary of variations to set
       **/
      setVariations: function (variations) {
        var entries = Object.entries(variations);
        var vars = exports.malloc(8 * entries.length);
        entries.forEach(function (entry, i) {
          Module.HEAPU32[vars / 4 + i * 2 + 0] = _hb_tag(entry[0]);
          Module.HEAPF32[vars / 4 + i * 2 + 1] = entry[1];
        });
        exports.hb_font_set_variations(ptr, vars, entries.length);
        exports.free(vars);
      },
      /**
      * Set the font's font functions.
      * @param {object} fontFuncs The font functions.
      **/
      setFuncs: function (fontFuncs) {
        exports.hb_font_set_funcs(ptr, fontFuncs.ptr);
      },
      /**
      * Free the object.
      */
      destroy: function () {
        exports.hb_font_destroy(ptr);
        if (drawFuncsPtr) {
          exports.hb_draw_funcs_destroy(drawFuncsPtr);
          drawFuncsPtr = null;
          removeFunction(moveToPtr);
          removeFunction(lineToPtr);
          removeFunction(cubicToPtr);
          removeFunction(quadToPtr);
          removeFunction(closePathPtr);
        }
      }
    };
  }

  /**
  * Create a object representing a HarfBuzz font functions.
  **/
  function createFontFuncs() {
    var ptr = exports.hb_font_funcs_create();
    return {
      ptr: ptr,
      /**
      * Set the font's glyph extents function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} glyph The glyph ID.
      *
      * The function should return an object with the following properties, or null on failure:
      * @param {number} xBearing The x bearing of the glyph.
      * @param {number} yBearing The y bearing of the glyph.
      * @param {number} width The width of the glyph.
      * @param {number} height The height of the glyph.
      **/
      setGlyphExtentsFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, glyph, extentsPtr, user_data) {
          let font = createFont(null, fontPtr);
          let extents = func(font, glyph);
          font.destroy();
          if (extents) {
            Module.HEAP32[extentsPtr / 4] = extents.xBearing;
            Module.HEAP32[extentsPtr / 4 + 1] = extents.yBearing;
            Module.HEAP32[extentsPtr / 4 + 2] = extents.width;
            Module.HEAP32[extentsPtr / 4 + 3] = extents.height;
            return 1;
          }
          return 0;
        }, 'ippipp');
        exports.hb_font_funcs_set_glyph_extents_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph from name function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {string} name The glyph name.
      *
      * The function should return an object with the following properties, or null on failure:
      * @param {number} glyph The glyph ID.
      **/
      setGlyphFromNameFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, namePtr, len, glyphPtr, user_data) {
          let font = createFont(null, fontPtr);
          let name = _utf8_ptr_to_string(namePtr, len);
          let glyph = func(font, name);
          font.destroy();
          if (glyph) {
            Module.HEAPU32[glyphPtr / 4] = glyph;
            return 1;
          }
          return 0;
        }, 'ipppipp');
        exports.hb_font_funcs_set_glyph_from_name_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph horizontal advance function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} glyph The glyph ID.
      *
      * The function should return the horizontal advance of the glyph.
      **/
      setGlyphHAdvanceFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, glyph, user_data) {
          let font = createFont(null, fontPtr);
          let advance = func(font, glyph);
          font.destroy();
          return advance;
        }, 'ippip');
        exports.hb_font_funcs_set_glyph_h_advance_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph vertical advance function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} glyph The glyph ID.
      *
      * The function should return the vertical advance of the glyph.
      **/
      setGlyphVAdvanceFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, glyph, user_data) {
          let font = createFont(null, fontPtr);
          let advance = func(font, glyph);
          font.destroy();
          return advance;
        }, 'ippip');
        exports.hb_font_funcs_set_glyph_v_advance_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph horizontal origin function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} glyph The glyph ID.
      *
      * The function should return the x and y horizontal origin of the glyph, or null on failure.
      **/
      setGlyphHOriginFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, glyph, xPtr, yPtr, user_data) {
          let font = createFont(null, fontPtr);
          let origin = func(font, glyph);
          font.destroy();
          if (origin) {
            Module.HEAP32[xPtr / 4] = origin[0];
            Module.HEAP32[yPtr / 4] = origin[1];
            return 1;
          }
          return 0;
        }, 'ippippp');
        exports.hb_font_funcs_set_glyph_h_origin_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph vertical origin function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} glyph The glyph ID.
      *
      * The function should return the x and y vertical origin of the glyph, or null on failure.
      **/
      setGlyphVOriginFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, glyph, xPtr, yPtr, user_data) {
          let font = createFont(null, fontPtr);
          let origin = func(font, glyph);
          font.destroy();
          if (origin) {
            Module.HEAP32[xPtr / 4] = origin[0];
            Module.HEAP32[yPtr / 4] = origin[1];
            return 1;
          }
          return 0;
        }, 'ippippp');
        exports.hb_font_funcs_set_glyph_v_origin_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph horizontal kerning function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} firstGlyph The first glyph ID.
      * @param {number} secondGlyph The second glyph ID.
      *
      * The function should return the horizontal kerning of the glyphs.
      **/
      setGlyphHKerningFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, firstGlyph, secondGlyph, user_data) {
          let font = createFont(null, fontPtr);
          let kerning = func(font, firstGlyph, secondGlyph);
          font.destroy();
          return kerning;
        }, 'ippiip');
        exports.hb_font_funcs_set_glyph_h_kerning_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's glyph name function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} glyph The glyph ID.
      *
      * The function should return the name of the glyph, or null on failure.
      **/
      setGlyphNameFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, glyph, namePtr, size, user_data) {
          let font = createFont(null, fontPtr);
          let name = func(font, glyph);
          font.destroy();
          if (name) {
            utf8Encoder.encodeInto(name, Module.HEAPU8.subarray(namePtr, namePtr + size));
            return 1;
          }
          return 0;
        }, 'ippipip');
        exports.hb_font_funcs_set_glyph_name_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's nominal glyph function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} unicode The unicode.
      *
      * The function should return the nominal glyph of the unicode, or null on failure.
      **/
      setNominalGlyphFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, unicode, glyphPtr, user_data) {
          let font = createFont(null, fontPtr);
          let glyph = func(font, unicode);
          font.destroy();
          if (glyph) {
            Module.HEAPU32[glyphPtr / 4] = glyph;
            return 1;
          }
          return 0;
        }, 'ippipp');
        exports.hb_font_funcs_set_nominal_glyph_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's variation glyph function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      * @param {number} unicode The unicode.
      * @param {number} variationSelector The variation selector.
      *
      * The function should return the variation glyph of the unicode, or null on failure.
      **/
      setVariationGlyphFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, unicode, variationSelector, glyphPtr, user_data) {
          let font = createFont(null, fontPtr);
          let glyph = func(font, unicode, variationSelector);
          font.destroy();
          if (glyph) {
            Module.HEAPU32[glyphPtr / 4] = glyph;
            return 1;
          }
          return 0;
        }, 'ippiipp');
        exports.hb_font_funcs_set_variation_glyph_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's horizontal extents function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      *
      * The function should return an object with the following properties, or null on failure:
      * @param {number} ascender The ascender of the font.
      * @param {number} descender The descender of the font.
      * @param {number} lineGap The line gap of the font.
      **/
      setFontHExtentsFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, extentsPtr, user_data) {
          let font = createFont(null, fontPtr);
          let extents = func(font);
          font.destroy();
          if (extents) {
            Module.HEAP32[extentsPtr / 4] = extents.ascender;
            Module.HEAP32[extentsPtr / 4 + 1] = extents.descender;
            Module.HEAP32[extentsPtr / 4 + 2] = extents.lineGap;
            return 1;
          }
          return 0;
        }, 'ipppp');
        exports.hb_font_funcs_set_font_h_extents_func(ptr, funcPtr, 0, 0);
      },
      /**
      * Set the font's vertical extents function.
      * @param {function} func The function to set.
      *
      * The function takes the following arguments:
      * @param {object} font The font.
      *
      * The function should return an object with the following properties, or null on failure:
      * @param {number} ascender The ascender of the font.
      * @param {number} descender The descender of the font.
      * @param {number} lineGap The line gap of the font.
      **/
      setFontVExtentsFunc: function (func) {
        let funcPtr = addFunction(function (fontPtr, font_data, extentsPtr, user_data) {
          let font = createFont(null, fontPtr);
          let extents = func(font);
          font.destroy();
          if (extents) {
            Module.HEAP32[extentsPtr / 4] = extents.ascender;
            Module.HEAP32[extentsPtr / 4 + 1] = extents.descender;
            Module.HEAP32[extentsPtr / 4 + 2] = extents.lineGap;
            return 1;
          }
          return 0;
        }, 'ipppp');
        exports.hb_font_funcs_set_font_v_extents_func(ptr, funcPtr, 0, 0);
      },
      destroy: function () {
        exports.hb_font_funcs_destroy(ptr);
      }
    };
  }

  /**
  * Create an object representing a Harfbuzz buffer.
  * @param {number} ptr Optional. The pointer to the buffer.
  **/
  function createBuffer(ptr) {
    var ptr = ptr ? exports.hb_buffer_reference(ptr) : exports.hb_buffer_create();
    return {
      ptr: ptr,
      /**
      * Add text to the buffer.
      * @param {string} text Text to be added to the buffer.
      * @param {number} itemOffset Optional. The offset of the first character to add to the buffer.
      * @param {number} itemLength Optional. The number of characters to add to the buffer, or null for the end of text.
      **/
      addText: function (text, itemOffset = 0, itemLength = null) {
        const str = _string_to_utf16_ptr(text);
        if (itemLength == null) itemLength = str.length;
        exports.hb_buffer_add_utf16(ptr, str.ptr, str.length, itemOffset, itemLength);
        str.free();
      },
      /**
      * Add code points to the buffer.
      * @param {number[]} codePoints Array of code points to be added to the buffer.
      * @param {number} itemOffset Optional. The offset of the first code point to add to the buffer.
      * @param {number} itemLength Optional. The number of code points to add to the buffer, or null for the end of the array.
      */
      addCodePoints: function (codePoints, itemOffset = 0, itemLength = null) {
        let codePointsPtr = exports.malloc(codePoints.length * 4);
        let codePointsArray = Module.HEAPU32.subarray(codePointsPtr / 4, codePointsPtr / 4 + codePoints.length);
        codePointsArray.set(codePoints);
        if (itemLength == null) itemLength = codePoints.length;
        exports.hb_buffer_add_codepoints(ptr, codePointsPtr, codePoints.length, itemOffset, itemLength);
        exports.free(codePointsPtr);
      },
      /**
      * Set buffer script, language and direction.
      *
      * This needs to be done before shaping.
      **/
      guessSegmentProperties: function () {
        return exports.hb_buffer_guess_segment_properties(ptr);
      },
      /**
      * Set buffer direction explicitly.
      * @param {string} direction: One of "ltr", "rtl", "ttb" or "btt"
      */
      setDirection: function (dir) {
        exports.hb_buffer_set_direction(ptr, {
          ltr: 4,
          rtl: 5,
          ttb: 6,
          btt: 7
        }[dir] || 0);
      },
      /**
      * Set buffer flags explicitly.
      * @param {string[]} flags: A list of strings which may be either:
      * "DEFAULT"
      * "BOT"
      * "EOT"
      * "PRESERVE_DEFAULT_IGNORABLES"
      * "REMOVE_DEFAULT_IGNORABLES"
      * "DO_NOT_INSERT_DOTTED_CIRCLE"
      * "VERIFY"
      * "PRODUCE_UNSAFE_TO_CONCAT"
      * "PRODUCE_SAFE_TO_INSERT_TATWEEL"
      */
      setFlags: function (flags) {
        var flagsValue = 0
        flags.forEach(s => flagsValue |= bufferFlags[s] || 0);
        exports.hb_buffer_set_flags(ptr, flagsValue);
      },
      /**
      * Set buffer language explicitly.
      * @param {string} language: The buffer language
      */
      setLanguage: function (language) {
        var str = _string_to_ascii_ptr(language);
        exports.hb_buffer_set_language(ptr, exports.hb_language_from_string(str.ptr, -1));
        str.free();
      },
      /**
      * Set buffer script explicitly.
      * @param {string} script: The buffer script
      */
      setScript: function (script) {
        var str = _string_to_ascii_ptr(script);
        exports.hb_buffer_set_script(ptr, exports.hb_script_from_string(str.ptr, -1));
        str.free();
      },
      /**
      * Set the Harfbuzz clustering level.
      *
      * Affects the cluster values returned from shaping.
      * @param {number} level: Clustering level. See the Harfbuzz manual chapter
      * on Clusters.
      **/
      setClusterLevel: function (level) {
        exports.hb_buffer_set_cluster_level(ptr, level)
      },
      /**
      * Reset the buffer to its initial status.
      **/
      reset: function () {
        exports.hb_buffer_reset(ptr);
      },
      /**
      * Similar to reset(), but does not clear the Unicode functions and the
      * replacement code point.
      **/
      clearContents: function () {
        exports.hb_buffer_clear_contents(ptr);
      },
      /**
      * Set message func.
      * @param {function} func The function to set.
      *
      * The function should accept three arguments:
      * @param {object} buffer The buffer
      * @param {object} font The font
      * @param {string} message The message
      *
      * Returning false from this function will skip this shaping step and move to the next one.
      */
      setMessageFunc: function (func) {
        var traceFunc = function (bufferPtr, fontPtr, messagePtr, user_data) {
          var message = _utf8_ptr_to_string(messagePtr);
          var buffer = createBuffer(bufferPtr);
          var font = createFont(null, fontPtr);
          var result = func(buffer, font, message);
          buffer.destroy();
          font.destroy();
          return result ? 1 : 0;
        }
        var traceFuncPtr = addFunction(traceFunc, 'iiiii');
        exports.hb_buffer_set_message_func(ptr, traceFuncPtr, 0, 0);
      },
      /**
      * Get the the number of items in the buffer.
      * @returns {number} The buffer length.
      */
      getLength: function () {
        return exports.hb_buffer_get_length(ptr);
      },
      /**
      * Get the glyph information from the buffer.
      * @returns {object[]} The glyph information.
      *
      * The glyph information is returned as an array of objects with the
      * following properties:
      * @param {number} codepoint either a Unicode code point (before shaping) or a glyph index (after shaping).
      * @param {number} cluster The cluster index of the glyph.
      */
      getGlyphInfos: function () {
        var infosPtr32 = exports.hb_buffer_get_glyph_infos(ptr, 0) / 4;
        // hb_glyph_info_t struct: { codepoint, mask, cluster, var1, var2 } (5 uint32s)
        var infosArray = Module.HEAPU32.subarray(infosPtr32, infosPtr32 + this.getLength() * 5);
        var infos = [];
        for (var i = 0; i < infosArray.length; i += 5) {
          infos.push({
            codepoint: infosArray[i],
            cluster: infosArray[i + 2],
          });
        }
        return infos;
      },
      /**
      * Get the glyph positions from the buffer.
      * @returns {object[]} The glyph positions.
      *
      * The glyph positions are returned as an array of objects with the
      * following properties:
      * @param {number} x_advance The x advance of the glyph.
      * @param {number} y_advance The y advance of the glyph.
      * @param {number} x_offset The x offset of the glyph.
      * @param {number} y_offset The y offset of the glyph.
      *
      */
      getGlyphPositions: function () {
        var positionsPtr32 = exports.hb_buffer_get_glyph_positions(ptr, 0) / 4;
        if (positionsPtr32 == 0) {
          return [];
        }
        // hb_glyph_position_t struct: { x_advance, y_advance, x_offset, y_offset, var } (5 int32s)
        var positionsArray = Module.HEAP32.subarray(positionsPtr32, positionsPtr32 + this.getLength() * 5);
        var positions = [];
        for (var i = 0; i < positionsArray.length; i += 5) {
          positions.push({
            x_advance: positionsArray[i],
            y_advance: positionsArray[i + 1],
            x_offset: positionsArray[i + 2],
            y_offset: positionsArray[i + 3],
          });
        }
        return positions;
      },
      /**
      * Get the glyph information and positions from the buffer.
      * @returns {object[]} The glyph information and positions.
      *
      * The glyph information is returned as an array of objects with the
      * properties from getGlyphInfos and getGlyphPositions combined.
      */
      getGlyphInfosAndPositions: function () {
        var infosPtr32 = exports.hb_buffer_get_glyph_infos(ptr, 0) / 4;
        var infosArray = Module.HEAPU32.subarray(infosPtr32, infosPtr32 + this.getLength() * 5);

        var positionsPtr32 = exports.hb_buffer_get_glyph_positions(ptr, 0) / 4;
        var positionsArray = positionsPtr32 ? Module.HEAP32.subarray(positionsPtr32, positionsPtr32 + this.getLength() * 5) : null;

        var out = [];
        for (var i = 0; i < infosArray.length; i += 5) {
          var info = {
            codepoint: infosArray[i],
            cluster: infosArray[i + 2],
          };
          for (var [name, idx] of [['mask', 1], ['var1', 3], ['var2', 4]]) {
            Object.defineProperty(info, name, {
              value: infosArray[i + idx],
              enumerable: false
            });
          }
          if (positionsArray) {
            info.x_advance = positionsArray[i];
            info.y_advance = positionsArray[i + 1];
            info.x_offset = positionsArray[i + 2];
            info.y_offset = positionsArray[i + 3];
            Object.defineProperty(info, 'var', {
              value: positionsArray[i + 4],
              enumerable: false
            });
          }
          out.push(info);
        }
        return out;
      },
      /**
      * Update the glyph positions in the buffer.
      * @param {object[]} positions The new glyph positions.
      *
      * WARNING: Do not use unless you know what you are doing.
      */
      updateGlyphPositions: function (positions) {
        var positionsPtr32 = exports.hb_buffer_get_glyph_positions(ptr, 0) / 4;
        if (positionsPtr32 == 0) {
          return;
        }
        var len = Math.min(positions.length, this.getLength());
        var positionsArray = Module.HEAP32.subarray(positionsPtr32, positionsPtr32 + len * 5);
        for (var i = 0; i < len; i++) {
          positionsArray[i * 5] = positions[i].x_advance;
          positionsArray[i * 5 + 1] = positions[i].y_advance;
          positionsArray[i * 5 + 2] = positions[i].x_offset;
          positionsArray[i * 5 + 3] = positions[i].y_offset;
        }
      },
      /**
      * Serialize the buffer contents to a string.
      * @param {object} font Optional. The font to use for serialization.
      * @param {number} start Optional. The starting index of the glyphs to serialize.
      * @param {number} end Optional. The ending index of the glyphs to serialize.
      * @param {string} format Optional. The format to serialize the buffer contents to.
      * @param {string[]} flags Optional. The flags to use for serialization. A list of strings which may be either:
      * "DEFAULT"
      * "NO_CLUSTERS"
      * "NO_POSITIONS"
      * "NO_GLYPH_NAMES"
      * "GLYPH_EXTENTS"
      * "GLYPH_FLAGS"
      * "NO_ADVANCES"
      *
      * @returns {string} The serialized buffer contents.
      */
      serialize: function (font, start = 0, end = null, format = "TEXT", flags = []) {
        var sp = stackSave();
        if (end == null) end = this.getLength();
        var bufLen = 32 * 1024;
        var bufPtr = exports.malloc(bufLen);
        var bufConsumedPtr = stackAlloc(4);
        var flagsValue = 0;
        flags.forEach(flag => flagsValue |= bufferSerializeFlags[flag] || 0);
        var result = "";
        while (start < end) {
          start += exports.hb_buffer_serialize(ptr, start, end,
            bufPtr, bufLen, bufConsumedPtr,
            font ? font.ptr : 0, _hb_tag(format), flagsValue);
          var bufConsumed = Module.HEAPU32[bufConsumedPtr / 4];
          if (bufConsumed == 0) break;
          result += _utf8_ptr_to_string(bufPtr, bufConsumed);
        }
        exports.free(bufPtr);
        stackRestore(sp);
        return result;
      },
      /**
      * Return the buffer content type.
      *
      * @returns {string} The buffer content type. One of:
      * "INVALID"
      * "UNICODE"
      * "GLYPHS"
      */
      getContentType: function () {
        return bufferContentType[exports.hb_buffer_get_content_type(ptr)];
      },
      /**
      * Return the buffer contents as a JSON object.
      *
      * After shaping, this function will return an array of glyph information
      * objects. Each object will have the following attributes:
      *
      *   - g: The glyph ID
      *   - cl: The cluster ID
      *   - ax: Advance width (width to advance after this glyph is painted)
      *   - ay: Advance height (height to advance after this glyph is painted)
      *   - dx: X displacement (adjustment in X dimension when painting this glyph)
      *   - dy: Y displacement (adjustment in Y dimension when painting this glyph)
      *   - flags: Glyph flags like `HB_GLYPH_FLAG_UNSAFE_TO_BREAK` (0x1)
      **/
      json: function () {
        var buf = this.serialize(null, 0, null, "JSON", ["NO_GLYPH_NAMES", "GLYPH_FLAGS"]);
        var json = JSON.parse(buf);
        // For backward compatibility, as harfbuzz uses 'fl' for flags but earlier
        // we were doing the serialization ourselves and used 'flags'.
        json.forEach(function (glyph) {
          glyph.flags = glyph.fl || 0;
          delete glyph.fl;
        });
        return json;
      },
      /**
      * Free the object.
      */
      destroy: function () { exports.hb_buffer_destroy(ptr); }
    };
  }

  /**
  * Shape a buffer with a given font.
  *
  * This returns nothing, but modifies the buffer.
  *
  * @param {object} font: A font returned from `createFont`
  * @param {object} buffer: A buffer returned from `createBuffer` and suitably
  *   prepared.
  * @param {object} features: A string of comma-separated OpenType features to apply.
  */
  function shape(font, buffer, features) {
    var featuresPtr = 0;
    var featuresLen = 0;
    if (features) {
      features = features.split(",");
      featuresPtr = exports.malloc(16 * features.length);
      features.forEach(function (feature, i) {
        var str = _string_to_ascii_ptr(feature);
        if (exports.hb_feature_from_string(str.ptr, -1, featuresPtr + featuresLen * 16))
          featuresLen++;
        str.free();
      });
    }

    exports.hb_shape(font.ptr, buffer.ptr, featuresPtr, featuresLen);
    if (featuresPtr)
      exports.free(featuresPtr);
  }

  /**
  * Shape a buffer with a given font, returning a JSON trace of the shaping process.
  *
  * This function supports "partial shaping", where the shaping process is
  * terminated after a given lookup ID is reached. If the user requests the function
  * to terminate shaping after an ID in the GSUB phase, GPOS table lookups will be
  * processed as normal.
  *
  * @param {object} font: A font returned from `createFont`
  * @param {object} buffer: A buffer returned from `createBuffer` and suitably
  *   prepared.
  * @param {object} features: A string of comma-separated OpenType features to apply.
  * @param {number} stop_at: A lookup ID at which to terminate shaping.
  * @param {number} stop_phase: Either 0 (don't terminate shaping), 1 (`stop_at`
      refers to a lookup ID in the GSUB table), 2 (`stop_at` refers to a lookup
      ID in the GPOS table).
  */
  function shapeWithTrace(font, buffer, features, stop_at, stop_phase) {
    var trace = [];
    var currentPhase = TRACE_PHASE_DONT_STOP;
    var stopping = false;
    var failure = false;

    buffer.setMessageFunc((buffer, font, message) => {
      if (message.startsWith("start table GSUB"))
        currentPhase = TRACE_PHASE_GSUB;
      else if (message.startsWith("start table GPOS"))
        currentPhase = TRACE_PHASE_GPOS;

      if (currentPhase != stop_phase)
        stopping = false;

      if (failure)
        return true;

      if (stop_phase != TRACE_PHASE_DONT_STOP && currentPhase == stop_phase && message.startsWith("end lookup " + stop_at))
        stopping = true;

      if (stopping)
        return false;

      var traceBuf = buffer.serialize(font, 0, null, "JSON", ["NO_GLYPH_NAMES"]);

      trace.push({
        m: message,
        t: JSON.parse(traceBuf),
        glyphs: buffer.getContentType() == "GLYPHS",
      });

      return true;
    });

    shape(font, buffer, features, 0);
    return trace;
  }

  function version() {
    var sp = stackSave();
    var versionPtr = stackAlloc(12);
    exports.hb_version(versionPtr, versionPtr + 4, versionPtr + 8);
    var version = {
      major: Module.HEAPU32[versionPtr / 4],
      minor: Module.HEAPU32[(versionPtr + 4) / 4],
      micro: Module.HEAPU32[(versionPtr + 8) / 4],
    };
    stackRestore(sp);
    return version;
  }

  function version_string() {
    var versionPtr = exports.hb_version_string();
    return _utf8_ptr_to_string(versionPtr);
  }

  /**
   * Convert an OpenType script tag to HarfBuzz script.
   * @param {string} tag: The tag to convert.
   * @returns {string}: The script.
   */
  function otTagToScript(tag) {
    var hbTag = _hb_tag(tag);
    var script = exports.hb_ot_tag_to_script(hbTag);
    return _hb_untag(script);
  }

  /**
   * Convert an OpenType language tag to HarfBuzz language.
   * @param {string} tag: The tag to convert.
   * @returns {string}: The language.
   */
  function otTagToLanguage(tag) {
    var hbTag = _hb_tag(tag);
    var language = exports.hb_ot_tag_to_language(hbTag);
    return _language_to_string(language);
  }

  return {
    createBlob: createBlob,
    createFace: createFace,
    createFont: createFont,
    createFontFuncs: createFontFuncs,
    createBuffer: createBuffer,
    shape: shape,
    shapeWithTrace: shapeWithTrace,
    version: version,
    version_string: version_string,
    otTagToScript: otTagToScript,
    otTagToLanguage: otTagToLanguage,
  };
}

// Should be replaced with something more reliable
try {
  module.exports = hbjs;
} catch (e) { }

;
/*
 * render.js: draw a Nur al-Bayan card (pages/NNN.json) as the book prints it.
 *
 *   await NurBayan.init(window.NUR_ASSETS)     -> true when the Mushaf font is ready
 *   NurBayan.setCardFont("book" | "free")      font of the non-Qur'anic cards
 *   NurBayan.hasBookFont()                     assets.js carries the book's font
 *   NurBayan.renderCard(card, section, style)  -> <li> element
 *   NurBayan.renderPage(page, style)           -> <article> element
 *   NurBayan.fitRows(scope)                    after layout
 *   NurBayan.cardText(card, style, kind)       the drawn words of a card alone
 *   NurBayan.spokenText(card)                  its text for screen readers
 *
 * init takes the wasm and fonts as base64 (assets.js) or as bytes
 * (ArrayBuffer or Uint8Array), for a site that serves them as files.
 * style is fonts/fonts.json (colours, pills). Load ../fonts/fonts.css first,
 * and before init: vendor/hb.js, vendor/hbjs.js (harfbuzzjs 0.10.3), assets.js.
 * Once init has resolved, every card is drawn in SVG (HarfBuzz glyph paths).
 * No framework and no build step, so any page or app can reuse it.
 */
(function (root) {
  "use strict";

  const TATWEEL = "\u0640";

  // Where the book shows a letter's joining form, the source typed a tatweel
  // and the dataset records the form instead; draw the tatweel back.
  function insertions(card) {
    const before = {};
    const after = {};
    const add = (map, i) => { map[i] = (map[i] || 0) + 1; };
    const chars = Array.from(card.text);
    for (const f of card.forms || []) {
      // The book sets a dagger alif over the kashida, not stacked on the
      // letter's haraka (p. 27 بَٰـ): the kashida goes before it.
      let last = f.end - 1;
      while (last > f.start && chars[last] === "ٰ") last--;
      if (f.form === "initial" || f.form === "medial") add(after, last);
      if (f.form === "final" || f.form === "medial") add(before, f.start);
    }
    for (const m of card.lone_marks || []) add(before, m.index);
    return { before, after };
  }

  // One piece per character, each with the colour of its letter or mark.
  function pieces(card, from, to, lineBreak) {
    const chars = Array.from(card.text);
    const colour = {};
    const kind = {};
    for (const [i, k, c] of card.colours || []) {
      colour[i] = c;
      kind[i] = k;
    }
    // A kashida after a letter's marks still lengthens the letter, not a mark.
    const letterColour = (i) => {
      let j = i;
      while (j > 0 && kind[j] === "mark") j--;
      return colour[j];
    };
    const { before, after } = insertions(card);
    const out = [];
    for (let i = from; i < to; i++) {
      const own = colour[i] || null;
      // A tatweel takes the colour of the letter it lengthens.
      const near = own || colour[i + 1] || colour[i - 1] || "ink";
      for (let k = 0; k < (before[i] || 0); k++) out.push([TATWEEL, near]);
      out.push([i === lineBreak ? "\n" : chars[i], own]);
      for (let k = 0; k < (after[i] || 0); k++) out.push([TATWEEL, letterColour(i) || near]);
    }
    return out;
  }

  // Runs of one colour become one span; spaces join the run they sit in.
  function colourRuns(list, style) {
    const runs = [];
    let current;
    for (const [ch, c] of list) {
      const colour = c || current || "ink";
      if (!runs.length || colour !== current) {
        runs.push([ch, colour]);
        current = colour;
      } else {
        runs[runs.length - 1][0] += ch;
      }
    }
    const frag = document.createDocumentFragment();
    for (const [text, colour] of runs) {
      const span = document.createElement("span");
      span.style.color = (style.colours || {})[colour] || colour;
      span.dataset.colour = colour;
      span.textContent = text;
      frag.appendChild(span);
    }
    return frag;
  }

  // ---- Every card is drawn: HarfBuzz shapes its text in the font of its
  // role and every glyph becomes an SVG path in the colour of its own
  // character, since Chromium paints a mark in its letter's colour (Khaled
  // Hosny, csswg-drafts#699). Qur'anic examples take the Madinah Mushaf font
  // (KFGQPC Uthmanic Hafs v3.0); the rest the book's card Naskh (Simplified
  // Arabic Bold when assets.js carries it, else the shipped Noto Naskh).
  let fonts = null; // { quran, free, book? }
  let cardFont = "free";
  // The spaces between drawn words keep the drawing font's own width.
  const SPACE_FAMILY = { quran: "Nur Hafs Space", free: "Nur Free Space", book: "Nur Book Space" };

  // assets.js carries base64 text; a site that fetches the files passes bytes.
  function fromBase64(text) {
    if (text instanceof ArrayBuffer) return new Uint8Array(text);
    if (ArrayBuffer.isView(text)) return new Uint8Array(text.buffer, text.byteOffset, text.byteLength);
    const bin = atob(text);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function loadFont(hb, bytes, variations) {
    const face = hb.createFace(hb.createBlob(bytes), 0);
    const font = hb.createFont(face);
    if (variations) font.setVariations(variations);
    const ext = font.hExtents();
    return { hb, font, upem: face.upem, ascender: ext.ascender, descender: ext.descender,
      cmap: new Set(face.collectUnicodes()), paths: new Map() };
  }

  // assets: window.NUR_ASSETS from assets.js; needs vendor/hb.js and hbjs.js.
  // Resolves true when the Mushaf font is ready; on failure every card falls
  // back to plain text.
  async function init(assets) {
    try {
      const hb = root.hbjs(await root.createHarfBuzz({ wasmBinary: fromBase64(assets.wasm) }));
      const loaded = {};
      for (const [key, data] of [["quran", assets.quranFont], ["free", assets.freeFont], ["book", assets.bookFont]]) {
        if (!data) continue;
        const bytes = fromBase64(data);
        // Noto Naskh is a variable font: draw the bold the book prints.
        loaded[key] = loadFont(hb, bytes, key === "free" ? { wght: 700 } : null);
        loaded[key].space = SPACE_FAMILY[key];
        loaded[key].mushaf = key === "quran";
        if (root.FontFace && root.document) {
          const space = new FontFace(SPACE_FAMILY[key], bytes, { unicodeRange: "U+0020" });
          document.fonts.add(await space.load());
        }
      }
      fonts = loaded;
      cardFont = fonts.book ? "book" : "free";
      return Boolean(fonts.quran);
    } catch (err) {
      console.error("Card fonts unavailable:", err);
      fonts = null;
      return false;
    }
  }

  // "book" (the card font assets.js carries, if any) or "free" (Noto Naskh).
  function setCardFont(name) {
    if (fonts && fonts[name]) cardFont = name;
    return cardFont;
  }

  function hasBookFont() {
    return Boolean(fonts && fonts.book);
  }

  // The dataset follows hafs.json of quran-text; the Mushaf font wants two of
  // its characters spelt otherwise. For display only: the data never changes.
  const DISPLAY_MAP = { "۟": "ْ", "آ": "آ" };
  // Signs the book prints in its Naskh beside Mushaf words: they stay text.
  const MUSHAF_TEXT = /[\s\-:=.()←]/;
  // In the card font only spaces and line breaks stay text, so lines break
  // between words; digits would also need the browser's bidi (none in cards).
  const CARD_TEXT = /[\s0-9٠-٩]/;

  function shapeOnce(f, text, features) {
    const { hb, font } = f;
    const buf = hb.createBuffer();
    buf.addText(text);
    buf.setDirection("rtl");
    buf.guessSegmentProperties();
    buf.setClusterLevel(2); // CHARACTERS: marks keep their own clusters
    hb.shape(font, buf, features.join(","));
    const infos = buf.getGlyphInfos();
    const pos = buf.getGlyphPositions();
    buf.destroy();
    return infos.map((g, i) => ({ gid: g.codepoint, cl: g.cluster, ...pos[i] }));
  }

  // The Mushaf font's contextual ligatures swallow some marks and letters
  // into one glyph (إِ، رۡ، لۡأٓ، بِـَٔا، lam-lam-heh...). shapeWithTrace names
  // each ligature's components; the calt/liga/rlig features are then switched
  // off on each component coloured apart from the ligature's first character
  // (hb_feature_t start/end), so it is drawn as its own glyph.
  function ligatureSplits(f, text, colours, features) {
    const { hb, font } = f;
    const buf = hb.createBuffer();
    buf.addText(text);
    buf.setDirection("rtl");
    buf.guessSegmentProperties();
    buf.setClusterLevel(2);
    const trace = hb.shapeWithTrace(font, buf, features.join(","), 0, 0);
    buf.destroy();
    const extra = [];
    let prev = null;
    for (const entry of trace) {
      if (!entry.glyphs) continue;
      const m = /^ligated glyph at (\d+)/.exec(entry.m);
      if (prev && m) {
        const after = new Set(entry.t.map((g) => g.cl));
        const head = prev[Number(m[1])].cl;
        // Lam-alif is a required ligature in the card Naskh: split, it would
        // print a lone lam and alif, while the book prints the ligature with
        // its lam and alif in two colours (p. 24). It keeps the lam's colour.
        const lamAlif = !f.mushaf && text[head] === "ل";
        for (const g of prev) {
          const i = g.cl;
          if (!after.has(i) && colours[i] !== colours[head] && !lamAlif) {
            for (const ft of ["calt", "liga", "rlig"]) extra.push(`-${ft}[${i}:${i + 1}]`);
          }
        }
      }
      prev = entry.t;
    }
    return extra;
  }

  // One word (no spaces) -> glyphs in visual order with their colours.
  // key names the font: "quran" (default), "book" or "free".
  function shapeWord(text, colours, key) {
    const f = fonts[key || "quran"];
    const features = [];
    let glyphs = shapeOnce(f, text, features);
    for (let round = 0; round < 3; round++) {
      // Cluster level 2 leaves a character without a glyph of its own only
      // when a ligature took it in.
      const seen = new Set(glyphs.map((g) => g.cl));
      let swallowed = false;
      for (let i = 0; i < text.length; i++) if (!seen.has(i)) swallowed = true;
      if (!swallowed || new Set(colours).size < 2) break;
      const extra = ligatureSplits(f, text, colours, features);
      if (!extra.length) break;
      features.push(...extra);
      glyphs = shapeOnce(f, text, features);
    }
    let x = 0;
    for (const g of glyphs) {
      g.x = x + g.x_offset;
      g.y = g.y_offset;
      g.colour = colours[g.cl];
      x += g.x_advance;
    }
    return { glyphs, width: x, features };
  }

  function glyphPath(f, gid) {
    if (!f.paths.has(gid)) f.paths.set(gid, f.font.glyphToPath(gid));
    return f.paths.get(gid);
  }

  const SVG = "http://www.w3.org/2000/svg";

  function wordSvg(key, text, colours, style) {
    const f = fonts[key];
    const { upem, ascender, descender } = f;
    const { glyphs, width } = shapeWord(text, colours, key);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "nb-qw");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("viewBox", `0 ${-ascender} ${width} ${ascender - descender}`);
    svg.style.width = width / upem + "em";
    svg.style.height = (ascender - descender) / upem + "em";
    svg.style.verticalAlign = descender / upem + "em";
    // Site fix (scripts/book/nur-bayan-patch.ts): letters in reading order, then the marks over them.
    const isMark = (g) => /\p{M}/u.test(text[g.cl] || "");
    const painted = [...glyphs].sort((a, b) => isMark(a) - isMark(b) || a.cl - b.cl);
    for (const g of painted) {
      const d = glyphPath(f, g.gid);
      if (!d) continue;
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", d);
      path.setAttribute("transform", `translate(${g.x} ${-g.y}) scale(1 -1)`);
      path.setAttribute("fill", (style.colours || {})[g.colour] || g.colour);
      path.dataset.colour = g.colour;
      svg.appendChild(path);
    }
    return svg;
  }

  // pieces() -> words drawn in the font named by key, the rest (spaces, line
  // breaks, signs left as text) as text in its colour.
  function drawnRun(list, style, key) {
    const mushaf = key === "quran";
    const chars = [];
    const colours = [];
    let current = "ink";
    // Display rule, Mushaf font only: the madda of a plain آ takes the colour
    // of the harakat beside it, as the book prints a black alif with a red
    // madda where the harakat are red (pp. 65-89). The card Naskh prints آ in
    // one colour (p. 34), and HarfBuzz composes ا+ٓ back into it anyway.
    const markColour = (n) => {
      for (const k of [n - 1, n + 1, n - 2, n + 2]) {
        const e = list[k];
        if (e && /\p{Mn}/u.test(e[0]) && e[1]) return e[1];
      }
      return null;
    };
    list.forEach(([ch, c], n) => {
      current = c || current;
      for (const d of (mushaf && DISPLAY_MAP[ch]) || ch) {
        chars.push(d);
        const madda = ch === "آ" && d === "ٓ" && current === "ink";
        colours.push((madda && markColour(n)) || current);
      }
    });
    const f = fonts[key];
    const textOnly = mushaf ? MUSHAF_TEXT : CARD_TEXT;
    // In the card font a space before a punctuation mark is drawn with the word
    // before it, so a line never starts with «،» (the book keeps them together).
    const keepsPunct = (k) => !mushaf && chars[k] === " " && k > 0 && !/\s/.test(chars[k - 1])
      && /[،؛؟.:!]/.test(chars[k + 1] || "");
    const asText = (k) => !keepsPunct(k) && (textOnly.test(chars[k]) || !f.cmap.has(chars[k].codePointAt(0)));
    const frag = document.createDocumentFragment();
    let i = 0;
    while (i < chars.length) {
      let j = i;
      const text = asText(i);
      while (j < chars.length && asText(j) === text) j++;
      if (text) {
        frag.appendChild(colourRuns(chars.slice(i, j).map((ch, k) => [ch, colours[i + k]]), style));
      } else {
        frag.appendChild(wordSvg(key, chars.slice(i, j).join(""), colours.slice(i, j), style));
      }
      i = j;
    }
    return frag;
  }

  // In a rule table the book sets the signs in brackets after an example,
  // as in ( ـۡ ), on a line of their own under it.
  function bracketBreak(card, kind) {
    if (kind !== "rule_table") return -1;
    const m = /(\s\([^()]*\))+\s*$/.exec(card.text);
    return m ? Array.from(card.text.slice(0, m.index)).length : -1;
  }

  function cardText(card, style, kind) {
    const box = document.createElement("span");
    box.className = "nb-text";
    box.lang = "ar";
    const length = Array.from(card.text).length;
    const lineBreak = bracketBreak(card, kind);
    const role = (style.roles || {}).quran || {};
    const page = parseInt(card.id.slice(1, 4), 10);
    const naskh = (role.naskh_kinds || []).includes(kind) && page <= (role.naskh_last_page || Infinity);
    const key = card.script === "uthmani" && !naskh ? "quran" : cardFont;
    const drawn = Boolean(fonts && fonts[key]);
    const draw = drawn ? (list) => drawnRun(list, style, key) : (list) => colourRuns(list, style);
    if (drawn) {
      box.classList.add("nb-drawn");
      if (key === "quran") box.classList.add("nb-quran");
      else box.style.fontFamily = `"${fonts[key].space}", var(--card-font)`;
      box.setAttribute("aria-hidden", "true");
    }
    if (card.number) {
      const first = (card.colours || [])[0];
      box.appendChild(colourRuns([[card.number + TATWEEL + " ", first ? first[2] : "ink"]], style));
    }
    if (card.cells && card.cells.length > 1) {
      // Segmented pills: each cell sits in its own box with a divider.
      for (const [a, b] of card.cells) {
        const cell = document.createElement("span");
        cell.className = "nb-cell";
        cell.appendChild(draw(pieces(card, a, b, lineBreak)));
        box.appendChild(cell);
      }
    } else {
      box.appendChild(draw(pieces(card, 0, length, lineBreak)));
    }
    return box;
  }

  // The drawn card is hidden from screen readers; they read, and a copy takes,
  // the card's own text instead.
  function spokenText(card) {
    const span = document.createElement("span");
    span.className = "sr-only";
    span.lang = "ar";
    span.textContent = (card.number ? card.number + " " : "") + card.text;
    return span;
  }

  function renderCard(card, section, style) {
    const li = document.createElement("li");
    li.className = "nb-card nb-" + section.kind + " nb-" + card.script;
    if (!["story", "rule_definition", "rule_table"].includes(section.kind)) li.classList.add("nb-oneline");
    li.dataset.id = card.id;
    const pill = card.pill && (style.pills || {})[card.pill];
    if (pill) {
      li.style.setProperty("--fill", pill[0]);
      li.style.setProperty("--line", pill[1]);
    } else {
      li.classList.add("nb-plain");
    }
    const text = cardText(card, style, section.kind);
    if (text.classList.contains("nb-drawn")) li.appendChild(spokenText(card));
    li.appendChild(text);
    if (card.picture) {
      const pic = document.createElement("span");
      pic.className = "nb-picture";
      pic.textContent = "صورة: " + card.picture;
      li.appendChild(pic);
    }
    const id = document.createElement("span");
    id.className = "nb-id";
    id.lang = "en";
    id.textContent = card.id;
    li.appendChild(id);
    return li;
  }

  // Header values keep the source's colour markup: [red] {blue} <purple> ~green~.
  // A value is a string or {text, number, forms}; forms are the joining forms
  // the book prints with a kashida, at code-point offsets of the raw text.
  const HEADER_BRACKETS = { "[": ["]", "red"], "{": ["}", "blue"], "<": [">", "purple"], "~": ["~", "green"] };

  function headerRuns(value, style) {
    const v = typeof value === "string" ? { text: value } : value;
    const chars = Array.from(v.text);
    const after = new Set();
    for (const f of v.forms || []) if (f.form === "initial" || f.form === "medial") after.add(f.end - 1);
    const runs = [];
    let colour = "inherit";
    let close = null;
    const push = (s, c) => {
      if (runs.length && runs[runs.length - 1][1] === c) runs[runs.length - 1][0] += s;
      else runs.push([s, c]);
    };
    if (v.number) push(v.number + TATWEEL + " ", "inherit");
    chars.forEach((ch, i) => {
      if (close && ch === close) {
        colour = "inherit";
        close = null;
      } else if (!close && HEADER_BRACKETS[ch]) {
        [close, colour] = HEADER_BRACKETS[ch];
      } else {
        push(ch + (after.has(i) ? TATWEEL : ""), colour);
      }
    });
    return colourRuns(runs, style);
  }

  function renderPage(page, style) {
    const article = document.createElement("article");
    article.className = "nb-page";
    article.lang = "ar";
    const h = page.header || {};
    const title = document.createElement("h2");
    title.className = "nb-title";
    if (h.title) title.appendChild(headerRuns(h.title, style));
    else title.textContent = "صفحة " + page.page;
    article.appendChild(title);
    if (h.subtitle) {
      const sub = document.createElement("p");
      sub.className = "nb-subtitle";
      sub.appendChild(headerRuns(h.subtitle, style));
      article.appendChild(sub);
    }
    page.sections.forEach((section, n) => {
      const sec = document.createElement("section");
      sec.className = "nb-section nb-kind-" + section.kind;
      const label = section.options && section.options.label;
      const heading = document.createElement("h3");
      heading.className = label ? "nb-label" : "nb-label nb-hidden";
      heading.textContent = label || "القسم " + (n + 1);
      sec.appendChild(heading);
      // One list per printed row, so a short row sits centred as in the book.
      // A printed row may hold more cards than cols= says (p77 has six).
      const perRow = {};
      for (const card of section.cards) perRow[card.row] = (perRow[card.row] || 0) + 1;
      const cols = Math.max(Number((section.options && section.options.cols) || 1), ...Object.values(perRow));
      let list = null;
      let row;
      for (const card of section.cards) {
        if (!list || card.row !== row) {
          list = document.createElement("ul");
          list.className = "nb-grid nb-cols-" + cols;
          list.style.setProperty("--cols", cols);
          if (section.options && section.options.frame) list.classList.add("nb-frame-" + section.options.frame);
          sec.appendChild(list);
          row = card.row;
        }
        list.appendChild(renderCard(card, section, style));
      }
      article.appendChild(sec);
    });
    if (h.note) {
      // The book prints the note to teachers and parents at the page foot.
      const note = document.createElement("p");
      note.className = "nb-note";
      note.appendChild(headerRuns(h.note, style));
      article.appendChild(note);
    }
    return article;
  }

  // After layout: shrink each printed row by one factor until every card in it
  // fits on one line, as the book sets a row of cards in one size.
  function fitRows(scope) {
    for (const list of scope.querySelectorAll(".nb-grid")) {
      const cards = [...list.children].filter((li) => li.classList.contains("nb-oneline"));
      if (!cards.length) continue;
      let scale = 1;
      for (const li of cards) {
        const text = li.querySelector(".nb-text");
        const room = li.clientWidth - 16;
        const width = text.getBoundingClientRect().width;
        if (width > room) scale = Math.min(scale, room / width);
      }
      if (scale < 1) for (const li of cards) li.style.fontSize = (parseFloat(getComputedStyle(li).fontSize) * scale * 0.97) + "px";
    }
  }

  root.NurBayan = { init, setCardFont, hasBookFont, renderCard, renderPage, fitRows, shapeWord, pieces,
    cardText, spokenText };
})(typeof window !== "undefined" ? window : globalThis);

;
/*
 * nur-bayan-api.js: the site-facing part of the nur-bayan package. It loads
 * the package's own files over HTTP and draws into a Shadow DOM, so the host
 * page's CSS (class names, resets such as Tailwind's preflight) cannot reach
 * the cards. scripts/build_package.py appends it to hb.js, hbjs.js and
 * render.js to make nur-bayan/nur-bayan.js.
 *
 *   NurBayan.setup({ base })        folder of the package (default: the script's)
 *   await NurBayan.ready()          load the fonts once (page/card/word call it)
 *   await NurBayan.load(34)         -> the page's JSON
 *   await NurBayan.page(34, into)   -> element drawing the whole page
 *   await NurBayan.card(id, into)   -> element drawing one card
 *   await NurBayan.word(text, colours, into) -> element drawing one word
 *
 * into is optional: the element is appended to it when given.
 */
(function (root) {
  "use strict";

  const NB = root.NurBayan;
  const script = root.document && document.currentScript;
  let base = script && script.src ? new URL(".", script.src).href : "./";
  let starting = null;
  let style = null;
  let css = "";
  const pageCache = {};

  function setup(options) {
    if (options && options.base) base = new URL(String(options.base).replace(/\/?$/, "/"), location.href).href;
  }

  const url = (path) => new URL(path, base).href;

  async function fetched(path, as) {
    const res = await fetch(url(path));
    if (!res.ok) throw new Error(`nur-bayan: ${path} ${res.status}`);
    return res[as]();
  }

  // The text fonts (titles, notes, the spaces between drawn words) must live
  // in the document: Chromium ignores @font-face inside a shadow root.
  function addFontFaces() {
    const faces = [["Nur Naskh", "fonts/naskh.ttf", "font-weight: 400 700;"],
      ["Nur Heading", "fonts/heading.ttf", ""], ["Nur Book", "fonts/book.ttf", ""]];
    const sheet = document.createElement("style");
    sheet.textContent = faces.map(([family, file, extra]) =>
      `@font-face { font-family: "${family}"; src: url("${url(file)}") format("truetype"); ${extra} font-display: swap; }`).join("\n");
    document.head.appendChild(sheet);
  }

  function ready() {
    if (!starting) {
      starting = (async () => {
        const [wasm, quranFont, freeFont, bookFont, sheet, json] = await Promise.all([
          fetched("hb.wasm", "arrayBuffer"),
          fetched("fonts/quran.ttf", "arrayBuffer"),
          fetched("fonts/naskh.ttf", "arrayBuffer"),
          fetched("fonts/book.ttf", "arrayBuffer").catch(() => null),
          fetched("nur-bayan.css", "text"),
          fetched("style.json", "json"),
        ]);
        css = sheet;
        style = json;
        addFontFaces();
        if (!(await NB.init({ wasm, quranFont, freeFont, bookFont }))) throw new Error("nur-bayan: the fonts did not load");
      })();
      starting.catch(() => { starting = null; });
    }
    return starting;
  }

  function load(number) {
    const n = Number(number);
    if (!pageCache[n]) {
      pageCache[n] = fetched(`pages/${String(n).padStart(3, "0")}.json`, "json");
      pageCache[n].catch(() => { delete pageCache[n]; });
    }
    return pageCache[n];
  }

  // A host element with its own shadow root. The content is drawn again when
  // the host's width changes (a phone turned sideways), then fitted to it.
  function mount(into, build, inline) {
    const host = document.createElement(inline ? "span" : "div");
    host.className = "nur-bayan";
    host.dir = "rtl";
    host.lang = "ar";
    const shadow = host.attachShadow({ mode: "open" });
    const sheet = document.createElement("style");
    sheet.textContent = css;
    const box = document.createElement(inline ? "span" : "div");
    box.className = "nb-viewer";
    shadow.append(sheet, box);
    build(box);
    let width = 0;
    new ResizeObserver(() => {
      const w = host.clientWidth;
      if (!w || w === width) return;
      if (width) box.replaceChildren(), build(box);
      width = w;
      NB.fitRows(box);
    }).observe(host);
    if (into) into.appendChild(host);
    return host;
  }

  async function page(number, into) {
    await ready();
    const data = await load(number);
    return mount(into, (box) => box.appendChild(NB.renderPage(data, style)));
  }

  async function card(id, into) {
    await ready();
    const data = await load(parseInt(String(id).slice(1, 4), 10));
    for (const section of data.sections) {
      const found = section.cards.find((c) => c.id === id);
      if (!found) continue;
      return mount(into, (box) => {
        const list = document.createElement("ul");
        list.className = "nb-grid nb-cols-1";
        list.style.setProperty("--cols", 1);
        if (section.options && section.options.frame) list.classList.add("nb-frame-" + section.options.frame);
        list.appendChild(NB.renderCard(found, section, style));
        box.appendChild(list);
      });
    }
    throw new Error(`nur-bayan: no card ${id}`);
  }

  // colours as in the dataset: [[index, "base" | "mark", colour], ...];
  // options.script "uthmani" draws in the Mushaf font.
  async function word(text, colours, into, options) {
    await ready();
    const data = { id: "p000-word", text, colours: colours || [], script: (options && options.script) || "imlaei" };
    return mount(into, (box) => {
      box.appendChild(NB.spokenText(data));
      box.appendChild(NB.cardText(data, style, "word"));
    }, true);
  }

  Object.assign(NB, { setup, ready, load, page, card, word });
})(typeof window !== "undefined" ? window : globalThis);
